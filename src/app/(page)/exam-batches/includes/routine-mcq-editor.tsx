"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, CheckCircle2, Save, Send } from "lucide-react";
import {
  useGetExamQuery,
  useGetExamQuestionsQuery,
  useSaveExamQuestionsMutation,
  useUpdateQuestionImageMutation,
  usePublishExamMutation,
  type SaveExamQuestionsError,
} from "@/redux/api/examsApi";
import { extractErrorMessage, getApiErrorStatus } from "@/lib/api-error";
import { Loader, PageLoader } from "@/components/loaders";
import ErrorState from "@/components/error-state";
import StepQuestions from "../../mcq/create/includes/step-questions";
import { normalizeMarks } from "../../mcq/create/includes/marks";
import { questionsToComplete } from "../../mcq/create/includes/question-check";
import { optionalPaperProblems, type OptionalPaper } from "../../mcq/create/includes/sections";
import type { Question } from "../../mcq/create/includes/types";
import { describeRefusal, fingerprint, planSave, questionLabel } from "./question-save";

/** A minimal, questions-only MCQ editor for a batch routine exam: just add
 *  questions (manual or CSV) and publish — schedule/marks already come from the
 *  routine, so none of the course-exam fields are shown here. */
function snapshot(questions: Question[], optionalEnabled: boolean): Map<string, string> {
  return new Map(
    questions
      .filter((q) => q.text.trim())
      .map((q, i) => [q.id, fingerprint(q, optionalEnabled, i + 1)] as const)
      .filter(([id]) => /^\d+$/.test(id)),
  );
}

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
   * Returns false, with the problem shown, when the paper was refused.
   */
  const persistQuestions = async (): Promise<boolean> => {
    const optionalEnabled = Boolean(exam?.optional_enabled);
    const plan = planSave(questions, savedState.current, optionalEnabled);
    let current = questions;
    if (plan.items.length > 0 || plan.remove.length > 0) {
      setProgress(`${plan.items.length + plan.remove.length}টি পরিবর্তন সংরক্ষণ হচ্ছে…`);
      let result;
      try {
        result = await saveExamQuestions({ examId, questions: plan.items, delete: plan.remove }).unwrap();
      } catch (err) {
        if (getApiErrorStatus(err) !== 400) {
          const reason = extractErrorMessage(err);
          throw new Error(`${reason} কিছুই সংরক্ষণ হয়নি — আবার চেষ্টা করুন।`);
        }
        const refusal = describeRefusal(
          (err as { data?: SaveExamQuestionsError }).data,
          plan.localIds,
          questions,
          Boolean(paper),
        );
        setProblemIds(new Set(refusal.problemIds));
        if (refusal.problemIds[0]) setFocus({ id: refusal.problemIds[0] });
        setError(refusal.message);
        return false;
      }
      // New questions get their server id; everything else stays as typed.
      const newIds = new Map(plan.localIds.map((localId, i) => [localId, String(result.questions[i].id)]));
      const byId = new Map(result.questions.map((q) => [String(q.id), q]));
      current = questions
        .filter((q) => q.text.trim())
        .map((q) => {
          const id = newIds.get(q.id) ?? q.id;
          const fresh = byId.get(id);
          return fresh
            ? { ...q, id, imageUrl: fresh.image, imageAltText: fresh.image_alt_text, removeImage: false }
            : { ...q, id };
        });
    } else {
      current = questions.filter((q) => q.text.trim());
    }
    setProblemIds(new Set());
    setQuestions(current);
    savedState.current = snapshot(current, optionalEnabled);

    // Pictures go one by one after the text: a failed one does not undo the rest.
    const withImage = current.filter((q) => q.imageFile);
    const failed: string[] = [];
    for (let i = 0; i < withImage.length; i++) {
      const q = withImage[i];
      setProgress(`ছবি আপলোড হচ্ছে… (${i + 1}/${withImage.length})`);
      try {
        const uploaded = await updateQuestionImage({ id: Number(q.id), file: q.imageFile!, altText: q.imageAltText }).unwrap();
        current = current.map((item) =>
          item.id === q.id ? { ...item, imageUrl: uploaded.image, imageFile: null, imageAltText: uploaded.image_alt_text } : item,
        );
      } catch {
        failed.push(q.id);
      }
    }
    if (withImage.length > 0) setQuestions(current);
    if (failed.length > 0) {
      setProblemIds(new Set(failed));
      setFocus({ id: failed[0] });
      const names = failed.map((id) => questionLabel(current, id, Boolean(paper))).join(", ");
      setError(`প্রশ্নের লেখা সংরক্ষণ হয়েছে, কিন্তু ${names}-এর ছবি আপলোড হয়নি। আবার সংরক্ষণ করলে শুধু ছবিগুলো আবার যাবে।`);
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
