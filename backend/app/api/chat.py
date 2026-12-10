import uuid
from fastapi import APIRouter, Depends, HTTPException
from app.ai.rag_service import generate_rag_answer
from app.core.security import AuthenticatedUser, get_current_user
from app.database.supabase_client import get_supabase_admin
from app.schemas.models import ChatRequest, ChatResponse

router = APIRouter(prefix="/api", tags=["AI Chat"])


@router.post("/chat", response_model=ChatResponse)
async def chat_with_documents(
    body: ChatRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    conversation_id = body.conversation_id

    if not conversation_id:
        title = body.message[:60] + ("..." if len(body.message) > 60 else "")
        conv_resp = (
            supabase.table("conversations")
            .insert(
                {
                    "user_id": user.id,
                    "title": title,
                    "document_ids": body.document_ids,
                }
            )
            .execute()
        )
        conversation_id = conv_resp.data[0]["id"]
    else:
        conv_check = (
            supabase.table("conversations")
            .select("id, document_ids")
            .eq("id", conversation_id)
            .eq("user_id", user.id)
            .single()
            .execute()
        )
        if not conv_check.data:
            raise HTTPException(status_code=404, detail="Conversation not found")

    # Fetch recent history
    hist_resp = (
        supabase.table("messages")
        .select("role, content")
        .eq("conversation_id", conversation_id)
        .eq("user_id", user.id)
        .order("created_at", desc=False)
        .limit(10)
        .execute()
    )
    history = hist_resp.data or []

    # Save user message
    supabase.table("messages").insert(
        {
            "conversation_id": conversation_id,
            "user_id": user.id,
            "role": "user",
            "content": body.message,
        }
    ).execute()

    answer, citations = await generate_rag_answer(
        user_id=user.id,
        query=body.message,
        document_ids=body.document_ids,
        history=history,
    )

    msg_id = str(uuid.uuid4())
    supabase.table("messages").insert(
        {
            "id": msg_id,
            "conversation_id": conversation_id,
            "user_id": user.id,
            "role": "assistant",
            "content": answer,
            "citations": [c.model_dump() for c in citations],
        }
    ).execute()

    return ChatResponse(
        conversation_id=conversation_id,
        message_id=msg_id,
        answer=answer,
        citations=citations,
    )


@router.get("/conversations")
async def list_conversations(user: AuthenticatedUser = Depends(get_current_user)):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("conversations")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", desc=True)
        .execute()
    )
    return resp.data or []


@router.get("/conversations/{conversation_id}/messages")
async def get_conversation_messages(
    conversation_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    resp = (
        supabase.table("messages")
        .select("*")
        .eq("conversation_id", conversation_id)
        .eq("user_id", user.id)
        .order("created_at", desc=False)
        .execute()
    )
    return resp.data or []


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: str,
    user: AuthenticatedUser = Depends(get_current_user),
):
    supabase = get_supabase_admin()
    supabase.table("conversations").delete().eq("id", conversation_id).eq(
        "user_id", user.id
    ).execute()
    return {"deleted": True}
