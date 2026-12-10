import uuid
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile
from app.ai.llm_provider import LLMProvider
from app.core.config import get_settings
from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import get_supabase_admin
from app.schemas.models import (
    DocumentFavoriteRequest,
    DocumentRenameRequest,
    DocumentTagsRequest,
)
from app.services.document_processor import (
    chunk_pages,
    extract_pages_from_docx,
    extract_pages_from_pdf,
    extract_pages_from_txt,
)

router = APIRouter(prefix="/api/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = {"pdf", "txt", "docx"}
ALLOWED_MIME_TYPES = {
    "application/pdf",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
}


async def process_document_background(
    document_id: str,
    user_id: str,
    file_bytes: bytes,
    file_type: str,
) -> None:
    """Extract text, chunk, embed, and store vectors in background."""
    supabase = get_supabase_admin()
    try:
        supabase.table("documents").update({"status": "processing"}).eq("id", document_id).execute()

        if file_type == "pdf":
            pages = extract_pages_from_pdf(file_bytes)
        elif file_type == "docx":
            pages = extract_pages_from_docx(file_bytes)
        else:
            pages = extract_pages_from_txt(file_bytes)

        if not pages:
            raise ValueError("No readable text could be extracted from the document.")

        chunks = chunk_pages(pages)
        llm = LLMProvider()

        rows = []
        for chunk_idx, page_num, content in chunks:
            embedding = await llm.create_embedding(content)
            rows.append(
                {
                    "document_id": document_id,
                    "user_id": user_id,
                    "chunk_index": chunk_idx,
                    "page_number": page_num,
                    "content": content,
                    "token_count": len(content.split()),
                    "embedding": embedding,
                }
            )

        # Insert in batches of 50
        for i in range(0, len(rows), 50):
            supabase.table("document_chunks").insert(rows[i : i + 50]).execute()

        supabase.table("documents").update(
            {"status": "completed", "page_count": len(pages)}
        ).eq("id", document_id).execute()

        supabase.table("activity_logs").insert(
            {
                "user_id": user_id,
                "action": "document_processed",
                "resource_type": "document",
                "resource_id": document_id,
                "details": {"chunks": len(rows), "pages": len(pages)},
            }
        ).execute()
    except Exception as exc:
        supabase.table("documents").update(
            {"status": "failed", "error_message": str(exc)[:500]}
        ).eq("id", document_id).execute()


@router.post("/upload")
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
):
    settings = get_settings()
    filename = file.filename or "untitled"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported file type. Allowed: PDF, TXT, DOCX.")

    if file.content_type and file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail="Invalid MIME type.")

    file_bytes = await file.read()
    file_size = len(file_bytes)
    if file_size == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if file_size > settings.max_upload_size_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB}MB.",
        )

    doc_id = str(uuid.uuid4())
    storage_path = f"{user.id}/{doc_id}.{ext}"
    supabase = get_supabase_admin()

    supabase.storage.from_("documents").upload(
        path=storage_path,
        file=file_bytes,
        file_options={"content-type": file.content_type or "application/octet-stream"},
    )

    doc_record = {
        "id": doc_id,
        "user_id": user.id,
        "filename": filename,
        "file_type": ext,
        "file_size": file_size,
        "storage_path": storage_path,
        "status": "pending",
    }
    resp = supabase.table("documents").insert(doc_record).execute()

    supabase.table("activity_logs").insert(
        {
            "user_id": user.id,
            "action": "document_uploaded",
            "resource_type": "document",
            "resource_id": doc_id,
            "details": {"filename": filename, "file_size": file_size},
        }
    ).execute()

    background_tasks.add_task(process_document_background, doc_id, user.id, file_bytes, ext)
    return resp.data[0] if resp.data else doc_record


@router.get("")
async def list_documents(
    search: Optional[str] = Query(default=None),
    file_type: Optional[str] = Query(default=None),
    favorite_only: bool = Query(default=False),
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    query = (
        supabase.table("documents")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
    )
    if file_type and file_type in ALLOWED_EXTENSIONS:
        query = query.eq("file_type", file_type)
    if favorite_only:
        query = query.eq("is_favorite", True)
    if search:
        query = query.ilike("filename", f"%{search}%")

    resp = query.execute()
    return resp.data or []


@router.get("/stats/dashboard")
async def get_dashboard_stats(user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    docs = (
        supabase.table("documents")
        .select("id, filename, file_type, file_size, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .execute()
    ).data or []

    convs = (
        supabase.table("conversations")
        .select("id, title, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", desc=True)
        .execute()
    ).data or []

    logs = (
        supabase.table("activity_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    ).data or []

    total_storage = sum(d.get("file_size", 0) for d in docs)
    by_type = {"pdf": 0, "txt": 0, "docx": 0}
    for d in docs:
        ft = d.get("file_type", "")
        if ft in by_type:
            by_type[ft] += 1

    return {
        "total_documents": len(docs),
        "total_conversations": len(convs),
        "total_storage_bytes": total_storage,
        "recent_documents": docs[:5],
        "recent_activity": logs,
        "documents_by_type": by_type,
    }


@router.get("/{document_id}")
async def get_document(document_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("documents")
        .select("*")
        .eq("id", document_id)
        .eq("user_id", user.id)
        .single()
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Document not found")

    # Generate signed URL for preview/download
    signed = supabase.storage.from_("documents").create_signed_url(
        resp.data["storage_path"], 3600
    )
    return {**resp.data, "signed_url": signed.get("signedURL") if isinstance(signed, dict) else None}


@router.patch("/{document_id}/rename")
async def rename_document(
    document_id: str,
    body: DocumentRenameRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("documents")
        .update({"filename": body.filename})
        .eq("id", document_id)
        .eq("user_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Document not found")
    return resp.data[0]


@router.patch("/{document_id}/favorite")
async def toggle_favorite(
    document_id: str,
    body: DocumentFavoriteRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("documents")
        .update({"is_favorite": body.is_favorite})
        .eq("id", document_id)
        .eq("user_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Document not found")
    return resp.data[0]


@router.patch("/{document_id}/tags")
async def update_tags(
    document_id: str,
    body: DocumentTagsRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("documents")
        .update({"tags": body.tags})
        .eq("id", document_id)
        .eq("user_id", user.id)
        .execute()
    )
    if not resp.data:
        raise HTTPException(status_code=404, detail="Document not found")
    return resp.data[0]


@router.delete("/{document_id}")
async def delete_document(document_id: str, user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    doc_resp = (
        supabase.table("documents")
        .select("id, storage_path")
        .eq("id", document_id)
        .eq("user_id", user.id)
        .single()
        .execute()
    )
    if not doc_resp.data:
        raise HTTPException(status_code=404, detail="Document not found")

    try:
        supabase.storage.from_("documents").remove([doc_resp.data["storage_path"]])
    except Exception:
        pass

    supabase.table("documents").delete().eq("id", document_id).eq("user_id", user.id).execute()
    return {"deleted": True, "id": document_id}
