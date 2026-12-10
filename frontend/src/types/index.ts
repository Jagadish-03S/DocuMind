export interface DocumentItem {
  id: string;
  user_id: string;
  filename: string;
  file_type: 'pdf' | 'txt' | 'docx';
  file_size: number;
  storage_path: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  page_count: number;
  is_favorite: boolean;
  tags: string[];
  error_message?: string;
  created_at: string;
  updated_at: string;
  signed_url?: string;
}

export interface Citation {
  document_id: string;
  filename: string;
  page_number: number;
  snippet: string;
  similarity: number;
}

export interface MessageItem {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: Citation[];
  created_at: string;
}

export interface ConversationItem {
  id: string;
  title: string;
  document_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  total_documents: number;
  total_conversations: number;
  total_storage_bytes: number;
  recent_documents: DocumentItem[];
  recent_activity: Array<{
    id: string;
    action: string;
    resource_type: string;
    details: Record<string, unknown>;
    created_at: string;
  }>;
  documents_by_type: Record<string, number>;
}

export interface QuizQuestion {
  id: string;
  quiz_id: string;
  question_type: 'mcq' | 'true_false' | 'short_answer';
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  user_answer?: string;
  is_correct?: boolean;
  page_number: number;
}

export interface QuizItem {
  id: string;
  document_id: string;
  title: string;
  difficulty: string;
  score?: number;
  total_questions: number;
  completed_at?: string;
  created_at: string;
  questions?: QuizQuestion[];
}
