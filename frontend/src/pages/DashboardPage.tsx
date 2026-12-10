import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  MessageSquare,
  HardDrive,
  Upload,
  Sparkles,
  Activity,
  Clock,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DashboardStats } from '../types';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getDashboardStats()
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {user?.email?.split('@')[0] || 'Researcher'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Your AI-powered document intelligence workspace.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/documents"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
          >
            <Upload className="h-4 w-4 text-blue-600" />
            Quick Upload
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:opacity-95"
          >
            <Sparkles className="h-4 w-4" />
            AI Chat
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Documents</span>
            <FileText className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-2 text-3xl font-bold">
            {loading ? '—' : stats?.total_documents ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">AI Conversations</span>
            <MessageSquare className="h-5 w-5 text-violet-600" />
          </div>
          <p className="mt-2 text-3xl font-bold">
            {loading ? '—' : stats?.total_conversations ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Storage Used</span>
            <HardDrive className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold">
            {loading ? '—' : formatBytes(stats?.total_storage_bytes ?? 0)}
          </p>
        </div>
      </div>

      {/* Document Breakdown + Recent Documents */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <Clock className="h-4 w-4 text-blue-600" />
            Recently Uploaded Documents
          </h2>
          {stats?.recent_documents?.length ? (
            <div className="space-y-3">
              {stats.recent_documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{doc.filename}</p>
                    <p className="text-xs text-slate-500 uppercase">
                      {doc.file_type} • {formatBytes(doc.file_size)}
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    {doc.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No documents uploaded yet.</p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <Activity className="h-4 w-4 text-violet-600" />
            Recent Activity
          </h2>
          {stats?.recent_activity?.length ? (
            <div className="space-y-3">
              {stats.recent_activity.map((act) => (
                <div
                  key={act.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm last:border-0 dark:border-slate-800"
                >
                  <span className="capitalize">{act.action.replace(/_/g, ' ')}</span>
                  <span className="text-xs text-slate-400">
                    {new Date(act.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No recent activity.</p>
          )}
        </div>
      </div>
    </div>
  );
};
