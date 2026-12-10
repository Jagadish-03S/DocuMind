import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List
from fastapi import APIRouter, Depends, HTTPException
from app.ai.llm_provider import LLMProvider
from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import get_supabase_admin
from app.schemas.models import (
    CompareDocumentsRequest,
    QuizGenerateRequest,
    QuizSubmitRequest,
    SummarizeRequest,
)

router = APIRouter(prefix="/api", tags=["Intelligence"])


def _get_document_text(user_id: str, document_id: str, max_chars: int = 24000) -> tuple[str, str]:
    """Fetch document filename and concatenated chunk text with page markers."""
    supabase = get_supabase_admin()
    doc_resp = (
        supabase.table("documents")
        .select("id, filename, status")
        .eq("id", document_id)
        .eq("user_id", user_id)
        .single()
        .execute()
    )
    if not doc_resp.data:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc_resp.data["status"] != "completed":
        raise HTTPException(status_code=400, detail="Document is still processing or failed.")

    chunks_resp = (
        supabase.table("document_chunks")
        .select("page_number, content")
        .eq("document_id", document_id)
        .eq("user_id", user_id)
        .order("chunk_index", desc=False)
        .execute()
    )
    chunks = chunks_resp.data or []
    combined = "\n\n".join(f"[Page {c.get('page_number', 1)}] {c['content']}" for c in chunks)
    return doc_resp.data["filename"], combined[:max_chars]


@router.post("/summarize/{document_id}")
async def summarize_document(
    document_id: str,
    body: SummarizeRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    filename, text = _get_document_text(user.id, document_id)
    prompts = {
        "short": "Provide a concise 3-5 sentence executive summary of the document.",
        "detailed": "Provide a comprehensive, well-structured detailed summary covering all major sections.",
        "section_wise": "Provide a section-by-section breakdown summary with clear headings.",
        "important_points": "Extract the most important key points and takeaways as a bulleted list.",
        "technical": "Provide a technical summary focusing on architecture, algorithms, methodology, and metrics.",
        "beginner": "Explain the core concepts of this document in simple, beginner-friendly language.",
    }
    llm = LLMProvider()
    content = await llm.generate_text(
        system_prompt="You are DocuMind, an expert document analyst. Base your summary strictly on the provided text.",
        user_prompt=f"Document: {filename}\nTask: {prompts[body.summary_type]}\n\nContent:\n{text}",
    )

    supabase = get_supabase_admin()
    resp = (
        supabase.table("summaries")
        .insert(
            {
                "document_id": document_id,
                "user_id": user.id,
                "summary_type": body.summary_type,
                "content": content,
            }
        )
        .execute()
    )
    return resp.data[0]


@router.get("/summaries/{document_id}")
async def list_summaries(document_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("summaries")
        .select("*")
        .eq("document_id", document_id)
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return resp.data or []


@router.post("/research/analyze/{document_id}")
async def analyze_research_paper(
    document_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    filename, text = _get_document_text(user.id, document_id, max_chars=28000)
    system_prompt = """You are an academic research analyst. Extract a structured JSON report from the paper.
Return ONLY valid JSON with these exact keys:
title, abstract, research_problem, objectives, methodology, technologies_used, dataset_info, results, advantages, limitations, future_scope.
Include page references like (p. 2) where available. If a field is not present, state "Not specified in document."."""

    llm = LLMProvider()
    raw = await llm.generate_text(
        system_prompt=system_prompt,
        user_prompt=f"Filename: {filename}\n\nPaper Content:\n{text}",
        temperature=0.1,
    )
    cleaned = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        report_json = json.loads(cleaned)
    except json.JSONDecodeError:
        report_json = {"title": filename, "abstract": cleaned}

    supabase = get_supabase_admin()
    resp = (
        supabase.table("research_reports")
        .insert({"document_id": document_id, "user_id": user.id, "report": report_json})
        .execute()
    )
    return resp.data[0]


@router.get("/research/{document_id}")
async def get_research_report(document_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("research_reports")
        .select("*")
        .eq("document_id", document_id)
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    return resp.data[0] if resp.data else None


@router.post("/quiz/generate/{document_id}")
async def generate_quiz(
    document_id: str,
    body: QuizGenerateRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    filename, text = _get_document_text(user.id, document_id)
    system_prompt = f"""Generate {body.num_questions} educational quiz questions ({body.difficulty} difficulty) strictly from the document.
Allowed question_type values: {', '.join(body.question_types)}.
Return ONLY a JSON array of objects with keys:
question_type, question, options (array of strings for mcq, ["True", "False"] for true_false, [] for short_answer), correct_answer, explanation, page_number (integer)."""

    llm = LLMProvider()
    raw = await llm.generate_text(
        system_prompt=system_prompt,
        user_prompt=f"Document: {filename}\n\nContent:\n{text}",
        temperature=0.3,
    )
    cleaned = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        questions: List[Dict[str, Any]] = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=500, detail="Failed to parse generated quiz.") from exc

    supabase = get_supabase_admin()
    quiz_id = str(uuid.uuid4())
    supabase.table("quizzes").insert(
        {
            "id": quiz_id,
            "document_id": document_id,
            "user_id": user.id,
            "title": f"Quiz: {filename}",
            "difficulty": body.difficulty,
            "total_questions": len(questions),
        }
    ).execute()

    q_rows = []
    for q in questions:
        q_rows.append(
            {
                "id": str(uuid.uuid4()),
                "quiz_id": quiz_id,
                "user_id": user.id,
                "question_type": q.get("question_type", "mcq"),
                "question": q.get("question", ""),
                "options": q.get("options", []),
                "correct_answer": str(q.get("correct_answer", "")),
                "explanation": q.get("explanation", ""),
                "page_number": int(q.get("page_number", 1)),
            }
        )
    if q_rows:
        supabase.table("quiz_questions").insert(q_rows).execute()

    return {"id": quiz_id, "title": f"Quiz: {filename}", "questions": q_rows}


@router.get("/quizzes")
async def list_quizzes(user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("quizzes")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return resp.data or []


@router.get("/quiz/{quiz_id}")
async def get_quiz(quiz_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    quiz = (
        supabase.table("quizzes")
        .select("*")
        .eq("id", quiz_id)
        .eq("user_id", user.id)
        .single()
        .execute()
    )
    if not quiz.data:
        raise HTTPException(status_code=404, detail="Quiz not found")
    questions = (
        supabase.table("quiz_questions")
        .select("*")
        .eq("quiz_id", quiz_id)
        .eq("user_id", user.id)
        .execute()
    )
    return {**quiz.data, "questions": questions.data or []}


@router.post("/quiz/{quiz_id}/submit")
async def submit_quiz(
    quiz_id: str,
    body: QuizSubmitRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    questions = (
        supabase.table("quiz_questions")
        .select("*")
        .eq("quiz_id", quiz_id)
        .eq("user_id", user.id)
        .execute()
    ).data or []
    if not questions:
        raise HTTPException(status_code=404, detail="Quiz not found")

    score = 0
    for q in questions:
        user_ans = body.answers.get(q["id"], "").strip()
        is_correct = user_ans.lower() == str(q["correct_answer"]).strip().lower()
        if is_correct:
            score += 1
        supabase.table("quiz_questions").update(
            {"user_answer": user_ans, "is_correct": is_correct}
        ).eq("id", q["id"]).execute()

    supabase.table("quizzes").update(
        {"score": score, "completed_at": datetime.now(timezone.utc).isoformat()}
    ).eq("id", quiz_id).execute()

    return {"quiz_id": quiz_id, "score": score, "total_questions": len(questions)}


@router.post("/documents/compare")
async def compare_documents(
    body: CompareDocumentsRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    name1, text1 = _get_document_text(user.id, body.document_id_1, max_chars=14000)
    name2, text2 = _get_document_text(user.id, body.document_id_2, max_chars=14000)

    system_prompt = """Compare the two documents strictly based on their content.
Return ONLY valid JSON with these keys:
similarities, differences, methodologies, results, advantages_disadvantages, missing_information, summary."""

    llm = LLMProvider()
    raw = await llm.generate_text(
        system_prompt=system_prompt,
        user_prompt=f"Document 1 ({name1}):\n{text1}\n\n---\n\nDocument 2 ({name2}):\n{text2}",
        temperature=0.2,
    )
    cleaned = raw.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    try:
        comparison = json.loads(cleaned)
    except json.JSONDecodeError:
        comparison = {"summary": cleaned}

    return {"document_1": name1, "document_2": name2, "comparison": comparison}
