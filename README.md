# DocuMind — AI-Powered Document Intelligence Platform

DocuMind is a full-stack AI document intelligence platform built with **React + TypeScript + Tailwind CSS**, **FastAPI (Python)**, **Supabase (PostgreSQL + pgvector + Auth + Storage)**, and configurable **LLM / Embedding providers** (OpenAI & Google Gemini).

## Features
- **Authentication & Security**: Supabase Auth (Sign up, Sign in, Password Reset), JWT verification on all backend routes, and PostgreSQL Row Level Security (RLS).
- **Document Management**: Drag-and-drop upload for PDF, DOCX, and TXT files, PyMuPDF text extraction with Tesseract OCR fallback, chunking, and pgvector embeddings.
- **RAG AI Chat**: Grounded Q&A with page-number citations, multi-conversation history, document scoping, and stop-generation support.
- **Research Paper Intelligence**: Structured extraction of title, abstract, problem, methodology, datasets, results, advantages, limitations, and future scope.
- **AI Summarization**: Short, detailed, section-wise, important points, technical, and beginner-friendly summaries.
- **Quiz & Learning Module**: Auto-generated MCQ, True/False, and Short Answer quizzes with scoring and explanations.
- **Document Comparison**: Side-by-side comparison of methodologies, results, similarities, and differences.

## Quick Start

### 1. Environment Setup
Copy `.env.example` to `.env` and fill in your Supabase and LLM API keys:
```bash
cp .env.example .env
```

### 2. Database Migration
Run `supabase/migrations/001_initial_schema.sql` in your Supabase SQL Editor to create all tables, pgvector indexes, RLS policies, and the `documents` storage bucket.

### 3. Backend (FastAPI)
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 4. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

### 5. Docker
```bash
docker-compose up --build
```

## Testing
```bash
cd backend
pytest
```
