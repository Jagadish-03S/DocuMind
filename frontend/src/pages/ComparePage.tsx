import React, { useEffect, useState } from 'react';
import { GitCompare, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { DocumentItem } from '../types';

export const ComparePage: React.FC = () => {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [doc1, setDoc1] = useState('');
  const [doc2, setDoc2] = useState('');
  const [comparison, setComparison] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    api.listDocuments().then((d) => setDocs(d.filter((x: DocumentItem) => x.status === 'completed')));
  }, []);

  const handleCompare = async () => {
    if (!doc1 || !doc2 || doc1 === doc2) {
      showToast('Please select two different documents', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await api.compareDocuments(doc1, doc2);
      setComparison(res.comparison);
      showToast('Comparison complete!', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Document Comparison</h1>
        <p className="text-sm text-slate-500">Compare methodologies, results, and findings side by side.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={doc1}
          onChange={(e) => setDoc1(e.target.value)}
          className="min-w-[220px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <option value="">First document...</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.filename}
            </option>
          ))}
        </select>

        <select
          value={doc2}
          onChange={(e) => setDoc2(e.target.value)}
          className="min-w-[220px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <option value="">Second document...</option>
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.filename}
            </option>
          ))}
        </select>

        <button
          onClick={handleCompare}
          disabled={!doc1 || !doc2 || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitCompare className="h-4 w-4" />}
          Compare
        </button>
      </div>

      {comparison && (
        <div className="grid gap-4 md:grid-cols-2">
          {Object.entries(comparison).map(([key, value]) => (
            <div
              key={key}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-wider text-violet-600">
                {key.replace(/_/g, ' ')}
              </h3>
              <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
