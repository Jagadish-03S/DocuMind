import React, { useEffect, useState, useCallback } from 'react';
import {
  Upload,
  Search,
  Star,
  Trash2,
  Edit2,
  Download,
  FileText,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { DocumentItem } from '../types';

export const DocumentsPage: React.FC = () => {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [fileType, setFileType] = useState('');
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const { showToast } = useToast();

  const fetchDocs = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listDocuments({ search, file_type: fileType, favorite_only: favoriteOnly });
      setDocs(data);
    } catch (err: any) {
      showToast(err.message || 'Failed to load documents', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, fileType, favoriteOnly, showToast]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await api.uploadDocument(file);
      }
      showToast('Document(s) uploaded and queued for processing!', 'success');
      fetchDocs();
    } catch (err: any) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleRename = async (doc: DocumentItem) => {
    const newName = prompt('Enter new filename:', doc.filename);
    if (!newName || newName === doc.filename) return;
    try {
      await api.renameDocument(doc.id, newName);
      showToast('Document renamed', 'success');
      fetchDocs();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this document permanently?')) return;
    try {
      await api.deleteDocument(id);
      showToast('Document deleted', 'success');
      fetchDocs();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  const handleDownload = async (id: string) => {
    try {
      const doc = await api.getDocument(id);
      if (doc.signed_url) window.open(doc.signed_url, '_blank');
      else showToast('Download URL unavailable', 'error');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Documents</h1>
          <p className="text-sm text-slate-500">Upload PDF, DOCX, or TXT files for AI analysis.</p>
        </div>
      </div>

      {/* Drag & Drop Upload */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          dragActive
            ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/20'
            : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
        }`}
      >
        {uploading ? (
          <Loader2 className="mb-2 h-8 w-8 animate-spin text-blue-600" />
        ) : (
          <Upload className="mb-2 h-8 w-8 text-blue-600" />
        )}
        <p className="text-sm font-medium">
          {uploading ? 'Uploading...' : 'Drag & drop files here, or click to browse'}
        </p>
        <p className="mt-1 text-xs text-slate-500">Supports PDF, DOCX, TXT (max 25MB)</p>
        <label className="mt-4 cursor-pointer rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          Select Files
          <input
            type="file"
            multiple
            accept=".pdf,.txt,.docx"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search documents..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-slate-900"
          />
        </div>
        <select
          value={fileType}
          onChange={(e) => setFileType(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <option value="">All Types</option>
          <option value="pdf">PDF</option>
          <option value="docx">DOCX</option>
          <option value="txt">TXT</option>
        </select>
        <button
          onClick={() => setFavoriteOnly((f) => !f)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium ${
            favoriteOnly
              ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950/40'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <Star className="h-4 w-4" />
          Favorites
        </button>
      </div>

      {/* Document List */}
      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <FileText className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="font-medium">No documents found</p>
          <p className="text-sm text-slate-500">Upload a document above to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-semibold">{doc.filename}</p>
                  <button
                    onClick={async () => {
                      await api.toggleFavorite(doc.id, !doc.is_favorite);
                      fetchDocs();
                    }}
                    className={doc.is_favorite ? 'text-amber-500' : 'text-slate-300 hover:text-amber-400'}
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500 uppercase">
                  {doc.file_type} • {(doc.file_size / 1024).toFixed(1)} KB • {doc.status}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  onClick={() => handleDownload(doc.id)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Download"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleRename(doc)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Rename"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(doc.id)}
                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
