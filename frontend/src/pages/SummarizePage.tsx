import React, { useEffect, useState } from 'react';
import { Sparkles, Copy, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { DocumentItem } from '../types';

const SUMMARY_TYPES = [
  { value: 'short', label: 'Short Summary' },
  { value: 'detailed', label: 'Detailed Summary' },
  { value: 'section_wise', label: 'Section-wise' },
  { value: 'important_points', label: 'Important Points' },
  { value: 'technical', label: 'Technical Summary' },
  { value: 'beginner', label: 'Beginner-friendly' },
];

export const SummarizePage: React.FC = () => {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [summaryType, setSummaryType] = useState('short');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    api.listDocuments().then((d) => setDocs(d.filter((x: DocumentItem) => x.status === 'completed')));
  }, []);

  const handleSummarize = async () => {
    if (!selectedId) return;
    setLoading(true);
    try {
      const res = await api.summarizeDocument(selectedId, summaryType);
      setContent(res.content);
      showToast('Summary generated!', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Summarization</h1>
        <p className="text-sm text-slate-500">Generate tailored summaries from any uploaded document.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-w-[240px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <option value="">Select document...</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.filename}
            </option>
          ))}
        </select>

        <select
          value={summaryType}
          onChange={(e) => setSummaryType(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          {SUMMARY_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>

        <button
          onClick={handleSummarize}
          disabled={!selectedId || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate Summary
        </button>
      </div>

      {content && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Generated Summary</h2>
            <button
              onClick={() => {
                navigator.clipboard.writeText(content);
                showToast('Copied to clipboard!', 'success');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:border-slate-700"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {content}
          </p>
        </div>
      )}
    </div>
  );
};
