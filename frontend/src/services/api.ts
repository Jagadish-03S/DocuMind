import { supabase } from './supabase';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function getAuthHeaders(): Promise<HeadersInit> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...headers,
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

export const api = {
  // Dashboard
  getDashboardStats: () => request<any>('/api/documents/stats/dashboard'),

  // Documents
  listDocuments: (params?: { search?: string; file_type?: string; favorite_only?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.file_type) qs.set('file_type', params.file_type);
    if (params?.favorite_only) qs.set('favorite_only', 'true');
    return request<any[]>(`/api/documents?${qs.toString()}`);
  },
  uploadDocument: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<any>('/api/documents/upload', { method: 'POST', body: formData });
  },
  getDocument: (id: string) => request<any>(`/api/documents/${id}`),
  renameDocument: (id: string, filename: string) =>
    request<any>(`/api/documents/${id}/rename`, {
      method: 'PATCH',
      body: JSON.stringify({ filename }),
    }),
  toggleFavorite: (id: string, is_favorite: boolean) =>
    request<any>(`/api/documents/${id}/favorite`, {
      method: 'PATCH',
      body: JSON.stringify({ is_favorite }),
    }),
  updateTags: (id: string, tags: string[]) =>
    request<any>(`/api/documents/${id}/tags`, {
      method: 'PATCH',
      body: JSON.stringify({ tags }),
    }),
  deleteDocument: (id: string) => request<any>(`/api/documents/${id}`, { method: 'DELETE' }),

  // Chat
  sendMessage: (
    payload: { conversation_id?: string; document_ids: string[]; message: string },
    signal?: AbortSignal
  ) =>
    request<any>('/api/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    }),
  listConversations: () => request<any[]>('/api/conversations'),
  getMessages: (conversationId: string) =>
    request<any[]>(`/api/conversations/${conversationId}/messages`),
  deleteConversation: (conversationId: string) =>
    request<any>(`/api/conversations/${conversationId}`, { method: 'DELETE' }),

  // Summarization
  summarizeDocument: (documentId: string, summary_type: string) =>
    request<any>(`/api/summarize/${documentId}`, {
      method: 'POST',
      body: JSON.stringify({ summary_type }),
    }),
  listSummaries: (documentId: string) => request<any[]>(`/api/summaries/${documentId}`),

  // Research
  analyzeResearch: (documentId: string) =>
    request<any>(`/api/research/analyze/${documentId}`, { method: 'POST' }),
  getResearchReport: (documentId: string) => request<any>(`/api/research/${documentId}`),

  // Quiz
  generateQuiz: (
    documentId: string,
    payload: { num_questions: number; difficulty: string; question_types: string[] }
  ) =>
    request<any>(`/api/quiz/generate/${documentId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listQuizzes: () => request<any[]>('/api/quizzes'),
  getQuiz: (quizId: string) => request<any>(`/api/quiz/${quizId}`),
  submitQuiz: (quizId: string, answers: Record<string, string>) =>
    request<any>(`/api/quiz/${quizId}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  // Compare
  compareDocuments: (document_id_1: string, document_id_2: string) =>
    request<any>('/api/documents/compare', {
      method: 'POST',
      body: JSON.stringify({ document_id_1, document_id_2 }),
    }),
};
