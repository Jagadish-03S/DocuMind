import React, { useEffect, useState, useRef } from 'react';
import { Send, Square, Plus, Trash2, BookOpen, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { ConversationItem, DocumentItem, MessageItem } from '../types';

export const ChatPage: React.FC = () => {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | undefined>();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    api.listConversations().then(setConversations).catch(() => {});
    api.listDocuments().then((docs) => {
      setDocuments(docs.filter((d: DocumentItem) => d.status === 'completed'));
    }).catch(() => {});
  }, []);

  const loadConversation = async (id: string) => {
    setActiveConvId(id);
    try {
      const msgs = await api.getMessages(id);
      setMessages(msgs);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg: MessageItem = {
      id: Date.now().toString(),
      conversation_id: activeConvId || '',
      role: 'user',
      content: input,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    const prompt = input;
    setInput('');
    setLoading(true);

    abortRef.current = new AbortController();
    try {
      const res = await api.sendMessage(
        { conversation_id: activeConvId, document_ids: selectedDocIds, message: prompt },
        abortRef.current.signal
      );
      if (!activeConvId) {
        setActiveConvId(res.conversation_id);
        api.listConversations().then(setConversations);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: res.message_id,
          conversation_id: res.conversation_id,
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          created_at: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      if (err.name !== 'AbortError') showToast(err.message || 'Chat failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const stopGeneration = () => {
    abortRef.current?.abort();
    setLoading(false);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Conversations Sidebar */}
      <div className="hidden w-64 shrink-0 flex-col rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900 md:flex">
        <button
          onClick={() => {
            setActiveConvId(undefined);
            setMessages([]);
          }}
          className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> New Chat
        </button>
        <div className="flex-1 space-y-1 overflow-y-auto">
          {conversations.map((c) => (
            <div
              key={c.id}
              onClick={() => loadConversation(c.id)}
              className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm ${
                activeConvId === c.id
                  ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="truncate">{c.title}</span>
              <button
                onClick={async (e) => {
                  e.stopPropagation();
                  await api.deleteConversation(c.id);
                  setConversations((prev) => prev.filter((x) => x.id !== c.id));
                  if (activeConvId === c.id) {
                    setActiveConvId(undefined);
                    setMessages([]);
                  }
                }}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex flex-1 flex-col rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {/* Document Scope Bar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
          <span className="text-xs font-medium text-slate-500">Scope:</span>
          {documents.length === 0 ? (
            <span className="text-xs text-slate-400">No processed documents</span>
          ) : (
            documents.map((d) => {
              const selected = selectedDocIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() =>
                    setSelectedDocIds((prev) =>
                      selected ? prev.filter((id) => id !== d.id) : [...prev, d.id]
                    )
                  }
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {d.filename}
                </button>
              );
            })
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
              <BookOpen className="mb-2 h-10 w-10" />
              <p className="font-medium text-slate-600 dark:text-slate-300">
                Ask anything about your documents
              </p>
              <p className="text-xs">Answers are grounded in your uploaded files with page citations.</p>
            </div>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.citations && m.citations.length > 0 && (
                  <div className="mt-3 border-t border-slate-200/60 pt-2 dark:border-slate-700">
                    <p className="mb-1 text-xs font-semibold text-slate-500">Sources:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {m.citations.map((c, idx) => (
                        <span
                          key={idx}
                          className="rounded-md bg-white px-2 py-0.5 text-xs text-slate-600 shadow-sm dark:bg-slate-900 dark:text-slate-300"
                          title={c.snippet}
                        >
                          {c.filename} (p. {c.page_number})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              DocuMind is thinking...
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-slate-200 p-3 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about your documents..."
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
          />
          {loading ? (
            <button
              type="button"
              onClick={stopGeneration}
              className="rounded-xl bg-rose-600 p-2.5 text-white hover:bg-rose-700"
              title="Stop generation"
            >
              <Square className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              className="rounded-xl bg-blue-600 p-2.5 text-white hover:bg-blue-700"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </form>
      </div>
    </div>
  );
};
