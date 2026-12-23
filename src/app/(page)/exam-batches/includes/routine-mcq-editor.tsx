"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Save, Send } from "lucide-react";
import {
  useGetExamQuery,
  useGetExamQuestionsQuery,
  useSaveExamQuestionsMutation,
  useUpdateQuestionImageMutation,
  usePublishExamMutation,
} from "@/redux/api/examsApi";
import { extractErrorMessage } from "@/lib/api-error";
import { Loader, PageLoader } from "@/components/loaders";
import ErrorState from "@/components/error-state";
import StepQuestions from "../../mcq/create/includes/step-questions";
import { normalizeMarks } from "../../mcq/create/includes/marks";
import { questionsToComplete } from "../../mcq/create/includes/question-check";
import { optionalPaperProblems, type OptionalPaper } from "../../mcq/create/includes/sections";
import type { Question } from "../../mcq/create/includes/types";
import { saveQuestionPaper, snapshot } from "../../mcq/create/includes/question-save";

/** A minimal, questions-only MCQ editor for a batch routine exam: just add
 *  questions (manual or CSV) and publish — schedule/marks already come from the
 *  routine, so none of the course-exam fields are shown here. */
export default function RoutineMcqEditor({
  examId,
  examTitle,
  onBack,
}: {
  examId: number;
  examTitle: string;
  onBack: () => void;
}) {
  const { data: exam, isLoading: examLoading } = useGetExamQuery(examId);
  const { data: questionsData, isLoading: questionsLoading } = useGetExamQuestionsQuery(examId);
  const [saveExamQuestions] = useSaveExamQuestionsMutation();
  const [updateQuestionImage] = useUpdateQuestionImageMutation();
  const [publishExam] = usePublishExamMutation();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [busyAction, setBusyAction] = useState<"save" | "publish" | null>(null);
  const busy = busyAction !== null;
  const [progress, setProgress] = useState("সংরক্ষণ করা হচ্ছে…");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [problemIds, setProblemIds] = useState<ReadonlySet<string>>(new Set());
  const [focus, setFocus] = useState<{ id: string } | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  /** Each saved question as the server has it, to send only what changed. */
  const savedState = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    if (initialized.current || !questionsData || !exam) return;
    initialized.current = true;
    const loaded: Question[] = questionsData.map((q) => ({
        id: String(q.id),
        text: q.question_text,
        imageUrl: q.image,
        imageFile: null,
        imageAltText: q.image_alt_text,
        removeImage: false,
        options: [q.option_a, q.option_b, q.option_c, q.option_d],
        correctIndex: (["A", "B", "C", "D"] as const).indexOf(q.correct_option),
        explanation: q.explanation,
        optionalSubject: q.optional_subject ?? "",
        marks: normalizeMarks(q.marks),
      }));
    setQuestions(loaded);
    savedState.current = snapshot(loaded, Boolean(exam?.optional_enabled));
  }, [questionsData, exam]);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const defaultMarks = normalizeMarks(exam?.marks_per_question) || "1";
  const paper: OptionalPaper | undefined = exam?.optional_enabled
    ? {
        subjects: exam.optional_subjects,
        commonMarks: exam.optional_common_marks,
        choiceMarks: exam.optional_choice_marks,
      }
    : undefined;

  /**
   * One request for all the text (all of it saved, or none), then pictures.
   * Returns false, with the problem shown, when anything did not go through.
   */
  const persistQuestions = async (): Promise<boolean> => {
    const optionalEnabled = Boolean(exam?.optional_enabled);
    const outcome = await saveQuestionPaper({
      questions,
      saved: savedState.current,
      optionalEnabled,
      bySection: Boolean(paper),
      send: (plan) => saveExamQuestions({ examId, ...plan }).unwrap(),
      uploadImage: (q) =>
        updateQuestionImage({ id: Number(q.id), file: q.imageFile!, altText: q.imageAltText }).unwrap(),
      onProgress: setProgress,
    });
    setQuestions(outcome.questions);
    savedState.current = outcome.saved;
    setProblemIds(new Set(outcome.problemIds));
    if (outcome.problemIds[0]) setFocus({ id: outcome.problemIds[0] });
    if (outcome.error) {
      setError(outcome.error);
      return false;
    }
    return true;
  };

  const run = async (publish: boolean) => {
    const incomplete = questionsToComplete(questions, {
      bySection: Boolean(paper),
      ignoreBlank: true,
    });
    if (incomplete) {
      setMessage(null);
      setError(incomplete);
      return;
    }
    setBusyAction(publish ? "publish" : "save");
    setProgress("সংরক্ষণ করা হচ্ছে…");
    setError(null);
    setMessage(null);
    try {
      if (!(await persistQuestions())) return;
      const problems = publish && paper ? optionalPaperProblems(questions, paper, defaultMarks) : [];
      if (problems.length > 0) {
        setError(`প্রশ্ন সংরক্ষণ হয়েছে, কিন্তু পরীক্ষা প্রকাশ হয়নি। ${problems.join(" ")}`);
      } else if (publish) {
        await publishExam(examId).unwrap();
        setMessage("প্রশ্ন সংরক্ষণ করে পরীক্ষা প্রকাশ করা হয়েছে।");
      } else {
        setMessage("প্রশ্ন সংরক্ষণ করা হয়েছে।");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : extractErrorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  if (examLoading || questionsLoading) return <PageLoader label="প্রশ্ন লোড হচ্ছে..." />;
  if (!exam) return <ErrorState message="পরীক্ষাটি খুঁজে পাওয়া যায়নি।" />;

  const published = exam.status === "published";
  const answered = questions.filter((q) => q.text.trim()).length;

  return (
    <div className="flex flex-col gap-5">
      <section className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900">
        <div className="h-1.5 bg-gradient-to-r from-cyan-500 via-blue-500 to-violet-500" />
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex min-w-0 items-center gap-4">
            <button type="button" onClick={onBack} className="grid size-11 shrink-0 place-items-center rounded-2xl border border-slate-800 text-blue-50 hover:bg-white/5">
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-xl font-bold text-blue-50">{examTitle}</h1>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${published ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/10 text-amber-400"}`}>
                  {published ? "প্রকাশিত" : "ড্রাফট"}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">MCQ প্রশ্ন যোগ করুন — ম্যানুয়ালি অথবা CSV দিয়ে।</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => run(false)}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-bold text-blue-50 hover:bg-white/5 disabled:opacity-50"
            >
              {busyAction === "save" ? <Loader className="size-4 border-white/30 border-t-white" /> : <Save size={16} />}
              {busyAction === "save" ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
            </button>
            <button
              type="button"
              onClick={() => run(true)}
              disabled={busy || answered === 0}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {busyAction === "publish" ? <Loader className="size-4 border-white/30 border-t-white" /> : <Send size={16} />}
              {busyAction === "publish" ? "প্রকাশ হচ্ছে…" : "সংরক্ষণ করে প্রকাশ করুন"}
            </button>
          </div>
        </div>
      </section>

      {error ? (
        <div ref={errorRef} className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-500" />
          <p className="text-sm text-red-400">{error}</p>
        </div>
      ) : null}
      {message ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-500" />
          <p className="text-sm text-emerald-400">{message}</p>
        </div>
      ) : null}
      {busy ? (
        <p className="rounded-2xl border border-slate-800 bg-slate-900 p-3 text-center text-sm text-slate-400">{progress}</p>
      ) : null}

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <StepQuestions
          questions={questions}
          paper={paper}
          defaultMarks={defaultMarks}
          onChange={setQuestions}
          problemIds={problemIds}
          focus={focus}
        />
      </section>
    </div>
  );
}
