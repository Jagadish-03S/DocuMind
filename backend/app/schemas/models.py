from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class DocumentRenameRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)


class DocumentTagsRequest(BaseModel):
    tags: List[str] = Field(default_factory=list)


class DocumentFavoriteRequest(BaseModel):
    is_favorite: bool


class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    document_ids: List[str] = Field(default_factory=list)
    message: str = Field(..., min_length=1, max_length=4000)


class Citation(BaseModel):
    document_id: str
    filename: str
    page_number: int
    snippet: str
    similarity: float


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    answer: str
    citations: List[Citation] = Field(default_factory=list)


class SummarizeRequest(BaseModel):
    summary_type: str = Field(
        default="short",
        pattern="^(short|detailed|section_wise|important_points|technical|beginner)$",
    )


class QuizGenerateRequest(BaseModel):
    num_questions: int = Field(default=5, ge=1, le=20)
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    question_types: List[str] = Field(default_factory=lambda: ["mcq", "true_false", "short_answer"])


class QuizSubmitRequest(BaseModel):
    answers: Dict[str, str]  # question_id -> user_answer


class CompareDocumentsRequest(BaseModel):
    document_id_1: str
    document_id_2: str
