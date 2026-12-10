import React, { useEffect, useState } from 'react';
import { GraduationCap, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useToast } from '../context/ToastContext';
import { DocumentItem, QuizItem } from '../types';

export const QuizPage: React.FC = () => {
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [quiz, setQuiz] = useState<QuizItem | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{ score: number; total_questions: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    api.listDocuments().then((d) => setDocs(d.filter((x: DocumentItem) => x.status === 'completed')));
  }, []);

  const handleGenerate = async () => {
    if (!selectedId) return;
    setLoading(true);
    setResult(null);
    setAnswers({});
    try {
      const res = await api.generateQuiz(selectedId, {
        num_questions: 5,
        difficulty,
        question_types: ['mcq', 'true_false', 'short_answer'],
      });
      setQuiz(res);
      showToast('Quiz generated!', 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    try {
      const res = await api.submitQuiz(quiz.id, answers);
      setResult(res);
      showToast(`Score: ${res.score}/${res.total_questions}`, 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Quiz & Learning Module</h1>
        <p className="text-sm text-slate-500">Test your understanding with AI-generated quizzes.</p>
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
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>

        <button
          onClick={handleGenerate}
          disabled={!selectedId || loading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <GraduationCap className="h-4 w-4" />}
          Generate Quiz
        </button>
      </div>

      {quiz?.questions && (
        <div className="space-y-4">
          {quiz.questions.map((q, idx) => (
            <div
              key={q.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="mb-3 font-medium">
                {idx + 1}. {q.question}
              </p>
              {q.options && q.options.length > 0 ? (
                <div className="space-y-2">
                  {q.options.map((opt) => (
                    <label key={opt} className="flex cursor-pointer items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={q.id}
                        value={opt}
                        checked={answers[q.id] === opt}
                        onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  placeholder="Your answer..."
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              )}

              {result && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {answers[q.id]?.toLowerCase() === q.correct_answer.toLowerCase() ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-500" />
                    )}
                    Correct Answer: {q.correct_answer}
                  </div>
                  <p className="mt-1 text-slate-600 dark:text-slate-300">{q.explanation}</p>
                </div>
              )}
            </div>
          ))}

          {!result && (
            <button
              onClick={handleSubmit}
              className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              Submit Quiz
            </button>
          )}
        </div>
      )}
    </div>
  );
};
