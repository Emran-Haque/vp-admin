"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import WizardHeader from "../../create/includes/wizard-header";
import StepBasicInfo from "../../create/includes/step-basic-info";
import StepQuestions from "../../create/includes/step-questions";
import StepReview from "../../create/includes/step-review";
import ExamSummary from "../../create/includes/exam-summary";
import { normalizeMarks, tallyExamPaper } from "../../create/includes/marks";
import { questionsToComplete } from "../../create/includes/question-check";
import { optionalPaperOf, optionalPaperProblems } from "../../create/includes/sections";
import TipsBox from "../../create/includes/tips-box";
import { negativeMarkProblem } from "@/lib/negative-mark";
import EditWizardFooter from "./includes/edit-wizard-footer";
import {
  useGetExamQuery,
  useGetExamQuestionsQuery,
  useUpdateExamMutation,
  useAddExamQuestionMutation,
  useUpdateQuestionMutation,
  useUpdateQuestionImageMutation,
  useDeleteQuestionMutation,
  usePublishExamMutation,
  usePublishExamResultMutation,
  useGetExamAttemptsQuery,
  useRecalculateLeaderboardMutation,
} from "@/redux/api/examsApi";
import { useGetCourseSubjectsQuery } from "@/redux/api/courseSubjectsApi";
import {
  combineDateTime,
  localDateTimeToIso,
  isoToTimeInput,
  isoToLocalDateTimeInput,
} from "@/lib/exam-datetime";
import { extractErrorMessage } from "@/lib/api-error";
import ErrorState from "@/components/error-state";
import { PageLoader } from "@/components/loaders";
import ConfirmActionDialog from "@/components/confirm-action-dialog";
import LinkCoursesButton from "@/components/link-courses-button";
import { usePermissions } from "@/hooks/use-permissions";
import LinkedCoursesBadge from "@/components/linked-courses-badge";
import type { ExamBasicInfo, Question } from "../../create/includes/types";

const optionLetters = ["A", "B", "C", "D"] as const;
const isPersisted = (id: string) => /^\d+$/.test(id);

export default function Page() {
  const params = useParams<{ id: string }>();
  const examId = Number(params.id);
  const { hasPermission } = usePermissions();

  const {
    data: exam,
    isLoading: isLoadingExam,
    isError: isExamError,
    error: examError,
  } = useGetExamQuery(examId, {
    skip: !examId,
  });
  const { data: questionsData, isLoading: isLoadingQuestions } = useGetExamQuestionsQuery(examId, {
    skip: !examId,
  });
  const { data: attemptsData } = useGetExamAttemptsQuery(
    { exam: examId },
    { skip: !examId || !exam || exam.status !== "published" }
  );
  const { data: courseSubjectsData, isLoading: isLoadingCourseSubjects } = useGetCourseSubjectsQuery(
    { course: exam?.course ?? undefined },
    { skip: !exam?.course }
  );

  const [updateExam] = useUpdateExamMutation();
  const [addExamQuestion] = useAddExamQuestionMutation();
  const [updateQuestion] = useUpdateQuestionMutation();
  const [updateQuestionImage] = useUpdateQuestionImageMutation();
  const [deleteQuestion] = useDeleteQuestionMutation();
  const [publishExam] = usePublishExamMutation();
  const [publishExamResult] = usePublishExamResultMutation();
  const [recalculateLeaderboard] = useRecalculateLeaderboardMutation();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [basicInfo, setBasicInfo] = useState<ExamBasicInfo | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [showRegradeConfirm, setShowRegradeConfirm] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const initializedRef = useRef(false);
  const originalQuestionIdsRef = useRef<Set<number>>(new Set());
  const originalCorrectOptionsRef = useRef<Map<number, string>>(new Map());
  /** Marks each question had when loaded — changing one forces a regrade. */
  const originalMarksRef = useRef<Map<number, string>>(new Map());

  useEffect(() => {
    if (initializedRef.current || !exam || !questionsData) return;
    initializedRef.current = true;

    const subjectName = courseSubjectsData?.results.find((s) => s.id === exam.subject)?.name ?? "";

    setBasicInfo({
      optionalEnabled: exam.optional_enabled ?? false,
      optionalSubjects: exam.optional_subjects ?? [],
      optionalCommonMarks: exam.optional_common_marks ?? "80",
      optionalChoiceMarks: exam.optional_choice_marks ?? "20",
      name: exam.title,
      // Batch/routine exams have no course — keep it empty rather than "null".
      course: exam.course != null ? String(exam.course) : "",
      subject: exam.subject != null ? String(exam.subject) : "",
      subjectName,
      duration: String(exam.duration_minutes),
      totalQuestions: String(exam.total_questions),
      passMark: exam.pass_mark_percentage,
      maxAttempts: String(exam.max_attempts ?? 1),
      marksPerQuestion: normalizeMarks(exam.marks_per_question),
      negativeMode: exam.negative_marking_mode ?? "flat",
      negativeMark: exam.negative_mark_per_wrong,
      negativePercentage: exam.negative_mark_percentage ?? "25",
      examDate: exam.exam_date ?? "",
      startTime: isoToTimeInput(exam.start_time),
      deadline: isoToLocalDateTimeInput(exam.end_time),
      resultPublishAt: isoToLocalDateTimeInput(exam.result_publish_at),
      leaderboardPublishAt: isoToLocalDateTimeInput(exam.leaderboard_publish_at),
      description: exam.instructions,
      status: exam.status === "published" || exam.status === "closed" ? "published" : "draft",
    });

    const loadedQuestions: Question[] = questionsData.map((q) => ({
      id: String(q.id),
      text: q.question_text,
      imageUrl: q.image,
      imageFile: null,
      imageAltText: q.image_alt_text,
      removeImage: false,
      options: [q.option_a, q.option_b, q.option_c, q.option_d],
      correctIndex: ["A", "B", "C", "D"].indexOf(q.correct_option),
      explanation: q.explanation,
      optionalSubject: q.optional_subject ?? "",
      marks: normalizeMarks(q.marks),
    }));
    setQuestions(loadedQuestions);
    originalQuestionIdsRef.current = new Set(questionsData.map((q) => q.id));
    originalCorrectOptionsRef.current = new Map(
      questionsData.map((q) => [q.id, q.correct_option])
    );
    originalMarksRef.current = new Map(questionsData.map((q) => [q.id, q.marks]));
  }, [exam, questionsData, courseSubjectsData]);

  // The lower save button sits below every question; its outcome shows up here.
  const outcomeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (saveError || saveMessage) outcomeRef.current?.scrollIntoView({ block: "center" });
  }, [saveError, saveMessage]);

  const hasResultImpactingChanges = () => {
    if (!basicInfo || !exam) return false;
    // Anything that changes what an already-submitted answer is worth.
    if (Number(basicInfo.negativeMark || 0) !== Number(exam.negative_mark_per_wrong || 0)) {
      return true;
    }
    if (basicInfo.negativeMode !== (exam.negative_marking_mode ?? "flat")) {
      return true;
    }
    if (
      Number(basicInfo.negativePercentage || 0) !==
      Number(exam.negative_mark_percentage || 0)
    ) {
      return true;
    }
    const originalMarks = originalMarksRef.current;
    const hasMarksChange = questions.some((q) => {
      if (!isPersisted(q.id)) return false;
      const before = originalMarks.get(Number(q.id));
      return before !== undefined && Number(before) !== Number(q.marks || before);
    });
    if (hasMarksChange) return true;

    const currentQuestionIds = new Set(
      questions.filter((q) => isPersisted(q.id)).map((q) => Number(q.id))
    );
    const hasRemovedQuestion = [...originalQuestionIdsRef.current].some(
      (id) => !currentQuestionIds.has(id)
    );
    const hasAddedQuestion = questions.some((q) => !isPersisted(q.id) && q.text.trim());
    const hasCorrectAnswerChange = questions.some((q) => {
      if (!isPersisted(q.id)) return false;
      const id = Number(q.id);
      return originalCorrectOptionsRef.current.get(id) !== optionLetters[q.correctIndex ?? 0];
    });

    return hasRemovedQuestion || hasAddedQuestion || hasCorrectAnswerChange;
  };

  const handleSave = async (skipRegradeConfirm = false) => {
    if (!basicInfo) return;

    const incomplete = questionsToComplete(questions, {
      bySection: basicInfo.optionalEnabled,
      ignoreBlank: true,
    });
    if (incomplete) {
      setSaveMessage(null);
      setSaveError(incomplete);
      // The same message twice in a row triggers no effect, so scroll here.
      requestAnimationFrame(() => outcomeRef.current?.scrollIntoView({ block: "center" }));
      return;
    }

    // Only a value the admin just typed is refused: an exam already saved with
    // a doubtful value can still have its other fields edited. Changing that
    // value re-marks every attempt, which is the client's call, not ours.
    const negativeValue =
      basicInfo.negativeMode === "percentage" ? basicInfo.negativePercentage : basicInfo.negativeMark;
    const savedNegativeValue =
      basicInfo.negativeMode === "percentage"
        ? exam?.negative_mark_percentage
        : exam?.negative_mark_per_wrong;
    const negativeTouched =
      basicInfo.negativeMode !== (exam?.negative_marking_mode ?? "flat") ||
      Number(negativeValue || 0) !== Number(savedNegativeValue || 0);
    const negativeProblem = negativeTouched
      ? negativeMarkProblem(basicInfo.negativeMode, negativeValue)
      : null;
    if (negativeProblem) {
      setSaveMessage(null);
      setSaveError(negativeProblem);
      requestAnimationFrame(() => outcomeRef.current?.scrollIntoView({ block: "center" }));
      return;
    }

    const shouldWarnAboutRegrade =
      exam?.status === "published" && hasResultImpactingChanges();
    if (shouldWarnAboutRegrade && !skipRegradeConfirm) {
      setShowRegradeConfirm(true);
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    const maxAttempts = Number(basicInfo.maxAttempts);
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20) {
      setSaveError("পরীক্ষার সুযোগ ১ থেকে ২০-এর মধ্যে একটি পূর্ণ সংখ্যা হতে হবে।");
      setIsSaving(false);
      return;
    }

    const durationMinutes = Number(basicInfo.duration) || 0;
    const startDateTime = combineDateTime(basicInfo.examDate, basicInfo.startTime);
    const endDateTime = localDateTimeToIso(basicInfo.deadline);

    try {
      await updateExam({
        id: examId,
        data: {
          title: basicInfo.name,
          optional_enabled: basicInfo.optionalEnabled,
          optional_subjects: basicInfo.optionalSubjects,
          optional_common_marks: basicInfo.optionalCommonMarks,
          optional_choice_marks: basicInfo.optionalChoiceMarks,
          subject: basicInfo.subject ? Number(basicInfo.subject) : null,
          instructions: basicInfo.description,
          duration_minutes: durationMinutes,
          marks_per_question: basicInfo.marksPerQuestion || "1",
          negative_marking_mode: basicInfo.negativeMode,
          negative_mark_per_wrong: basicInfo.negativeMark || "0",
          negative_mark_percentage: basicInfo.negativePercentage || "0",
          pass_mark_percentage: basicInfo.passMark || "0",
          max_attempts: maxAttempts,
          exam_date: basicInfo.examDate || undefined,
          start_time: startDateTime,
          end_time: endDateTime,
          ...(basicInfo.status !== "published" ? { status: basicInfo.status } : {}),
        },
      }).unwrap();
    } catch (err) {
      setSaveError(`পরীক্ষা সেভ করা যায়নি: ${extractErrorMessage(err)}`);
      setIsSaving(false);
      return;
    }

    const currentQuestionIds = new Set(
      questions.filter((q) => isPersisted(q.id)).map((q) => Number(q.id))
    );
    const removedQuestionIds = [...originalQuestionIdsRef.current].filter(
      (id) => !currentQuestionIds.has(id)
    );

    for (const id of removedQuestionIds) {
      try {
        await deleteQuestion(id).unwrap();
      } catch (err) {
        setSaveError(`প্রশ্ন ডিলিট করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSaving(false);
        return;
      }
    }

    const savedQuestionIds = new Set<number>();
    const savedCorrectOptions = new Map<number, string>();

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) continue;
      const correctOption = optionLetters[q.correctIndex ?? 0];
      const data = {
        question_text: q.text,
        image_alt_text: q.imageAltText,
        ...(q.removeImage && !q.imageFile ? { image: null } : {}),
        option_a: q.options[0] ?? "",
        option_b: q.options[1] ?? "",
        option_c: q.options[2] ?? "",
        option_d: q.options[3] ?? "",
        correct_option: correctOption,
        explanation: q.explanation,
        optional_subject: basicInfo.optionalEnabled ? (q.optionalSubject ?? "") : "",
        // Blank only happens on a brand-new question the admin left alone —
        // omitting it lets the server apply the exam default.
        ...(q.marks.trim() ? { marks: q.marks.trim() } : {}),
        order: i + 1,
      };
      try {
        let savedQuestion;
        if (isPersisted(q.id)) {
          savedQuestion = await updateQuestion({ id: Number(q.id), data }).unwrap();
        } else {
          savedQuestion = await addExamQuestion({ examId, data }).unwrap();
        }
        if (q.imageFile) {
          savedQuestion = await updateQuestionImage({
            id: savedQuestion.id,
            file: q.imageFile,
            altText: q.imageAltText,
          }).unwrap();
        }
        savedQuestionIds.add(savedQuestion.id);
        savedCorrectOptions.set(savedQuestion.id, correctOption);
        setQuestions((prev) => prev.map((item) =>
          item.id === q.id
            ? {
                ...item,
                id: String(savedQuestion.id),
                imageUrl: savedQuestion.image,
                imageFile: null,
                imageAltText: savedQuestion.image_alt_text,
                removeImage: false,
              }
            : item
        ));
      } catch (err) {
        setSaveError(`প্রশ্ন ${i + 1} সেভ করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSaving(false);
        return;
      }
    }

    if (basicInfo.status === "published" && exam?.status !== "published") {
      const paper = optionalPaperOf(basicInfo);
      const problems = paper
        ? optionalPaperProblems(questions, paper, basicInfo.marksPerQuestion || "1")
        : [];
      if (problems.length > 0) {
        originalQuestionIdsRef.current = savedQuestionIds;
        setSaveError(`চেঞ্জ সেভ হয়েছে, কিন্তু পরীক্ষা পাবলিশ হয়নি। ${problems.join(" ")}`);
        setIsSaving(false);
        return;
      }
      try {
        await publishExam(examId).unwrap();
      } catch (err) {
        // The questions are already stored; without this the next save would
        // try to delete the same ones again and stop there.
        originalQuestionIdsRef.current = savedQuestionIds;
        setSaveError(`পরীক্ষা পাবলিশ করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSaving(false);
        return;
      }
    }

    const resultPublishAt = localDateTimeToIso(basicInfo.resultPublishAt);
    const leaderboardPublishAt = localDateTimeToIso(basicInfo.leaderboardPublishAt);
    const resultScheduleChanged =
      basicInfo.resultPublishAt !== isoToLocalDateTimeInput(exam?.result_publish_at);
    const leaderboardScheduleChanged =
      basicInfo.leaderboardPublishAt !== isoToLocalDateTimeInput(exam?.leaderboard_publish_at);
    if (resultScheduleChanged || leaderboardScheduleChanged) {
      try {
        await publishExamResult({
          id: examId,
          data: {
            ...(resultScheduleChanged ? { result_publish_at: resultPublishAt ?? null } : {}),
            ...(leaderboardScheduleChanged ? { leaderboard_publish_at: leaderboardPublishAt ?? null } : {}),
          },
        }).unwrap();
      } catch (err) {
        setSaveError(`রেজাল্ট/লিডারবোর্ড শিডিউল সেভ করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSaving(false);
        return;
      }
    }

    let recalculatedAttempts: number | null = null;
    if (shouldWarnAboutRegrade) {
      try {
        const recalculated = await recalculateLeaderboard(examId).unwrap();
        recalculatedAttempts = recalculated.updated_attempts;
      } catch (err) {
        setSaveError(`চেঞ্জ সেভ হয়েছে, তবে রেজাল্ট আবার ক্যালকুলেট করা যায়নি: ${extractErrorMessage(err)}`);
        setIsSaving(false);
        return;
      }
    }

    originalQuestionIdsRef.current = savedQuestionIds;
    originalCorrectOptionsRef.current = savedCorrectOptions;
    setIsSaving(false);
    if (shouldWarnAboutRegrade) {
      setSaveMessage(
        recalculatedAttempts === null
          ? "চেঞ্জ সেভ হয়েছে। জমা দেওয়া রেজাল্ট আর লিডারবোর্ড আবার ক্যালকুলেট করা হয়েছে।"
          : `চেঞ্জ সেভ হয়েছে। ${recalculatedAttempts}টি জমা দেওয়া রেজাল্ট আর লিডারবোর্ড আবার ক্যালকুলেট করা হয়েছে।`
      );
      return;
    }
    setSaveMessage("চেঞ্জ সেভ হয়ে গেছে।");
  };

  if (isLoadingExam || isLoadingQuestions || isLoadingCourseSubjects || !basicInfo) {
    return <PageLoader label="পরীক্ষার তথ্য লোড হচ্ছে..." />;
  }

  if (isExamError || !exam) {
    return (
      <ErrorState
        message="পরীক্ষাটা পাওয়া যায়নি। API সার্ভারের কানেকশন চেক করুন।"
        error={isExamError ? examError : undefined}
      />
    );
  }

  const marksTally = tallyExamPaper(questions, basicInfo);
  const regradeAttemptCount = attemptsData?.count ?? 0;
  const regradeMessage = regradeAttemptCount > 0
    ? `এই পরীক্ষায় ইতিমধ্যে ${regradeAttemptCount} জন পরীক্ষা দিয়েছে বা শুরু করেছে। সেভ করলে তাদের রেজাল্ট আর লিডারবোর্ড আবার ক্যালকুলেট হবে।`
    : "এই পরীক্ষাটা পাবলিশড। কেউ হয়তো ইতিমধ্যে পরীক্ষা দিয়ে ফেলেছে, তাই সেভ করলে রেজাল্ট আর লিডারবোর্ড আবার ক্যালকুলেট হতে পারে।";

  return (
    <div className="flex flex-col gap-7">
      <WizardHeader
        step={step}
        status={basicInfo.status}
        title="পরীক্ষা এডিট করুন"
        subtitle="পরীক্ষার ইনফো আর প্রশ্নগুলো এডিট করুন"
        backHref="/mcq"
        onStepChange={setStep}
      />

      <EditWizardFooter
        step={step}
        isSaving={isSaving}
        onPrev={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : s))}
        onNext={() => setStep((s) => (s < 3 ? ((s + 1) as 2 | 3) : s))}
        onSave={handleSave}
      />

      {exam.course !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-5">
          <div className="min-w-0 flex-1">
            {(exam.linked_courses?.length ?? 0) > 0 ? (
              <>
                <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-cyan-100">
                  এই পরীক্ষা অন্য কোর্সেও আছে
                  <LinkedCoursesBadge kind="exam" id={exam.id} linked={exam.linked_courses ?? []} canUnlink />
                </p>
                <p className="mt-1 text-sm leading-6 text-cyan-100/70">
                  এখানে যা সেভ করবেন — প্রশ্ন, উত্তর, নম্বর, সময়, পাবলিশ — সব কোর্সে একসাথে বদলাবে। কোর্স ও বিষয় প্রতিটি কোর্সের নিজের থাকবে, ফলাফলও আলাদা।
                </p>
              </>
            ) : (
              <p className="text-sm leading-6 text-cyan-100/80">
                একই পরীক্ষা অন্য কোর্সেও দিতে চাইলে যোগ করুন — পরে এখান থেকে এডিট করলে সব কোর্সে একসাথে বদলাবে।
              </p>
            )}
          </div>
          {hasPermission("can_create_exam") ? (
            <LinkCoursesButton
              kind="exam"
              itemId={exam.id}
              itemTitle={exam.title}
              sourceCourseId={exam.course}
              linked={exam.linked_courses ?? []}
            />
          ) : null}
        </div>
      )}

      {exam.status === "published" && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-5">
          <RefreshCw size={20} className="mt-0.5 shrink-0 text-amber-400" />
          <div>
            <p className="text-sm font-bold text-amber-200">পাবলিশড পরীক্ষা এডিট করছেন</p>
            <p className="mt-1 text-sm leading-6 text-amber-100/75">
              প্রশ্ন, সঠিক উত্তর, নম্বর বা নেগেটিভ মার্কিং বদলালে সেভ করার সময় আগে যারা পরীক্ষা দিয়েছে তাদের রেজাল্ট আর লিডারবোর্ড আবার ক্যালকুলেট হবে।
            </p>
          </div>
        </div>
      )}

      {saveError && (
        <div ref={outcomeRef} className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-500" />
          <p className="text-sm text-red-500">{saveError}</p>
        </div>
      )}

      {saveMessage && (
        <div ref={outcomeRef} className="flex items-start gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
          <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-500" />
          <p className="text-sm text-emerald-500">{saveMessage}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-7">
          {step === 1 && <StepBasicInfo value={basicInfo} onChange={setBasicInfo} />}
          {step === 2 && (
            <StepQuestions
              questions={questions}
              paper={optionalPaperOf(basicInfo)}
              defaultMarks={basicInfo.marksPerQuestion || "1"}
              onChange={setQuestions}
            />
          )}
          {step === 3 && <StepReview basicInfo={basicInfo} questions={questions} published={false} />}
        </div>

        <div className="flex flex-col gap-6">
          <ExamSummary
            value={basicInfo}
            questionCount={marksTally.questionCount}
            totalMarks={marksTally.total}
            marksSummary={marksTally.summary}
          />
          <TipsBox step={step} />
        </div>
      </div>

      <EditWizardFooter
        step={step}
        isSaving={isSaving}
        onPrev={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : s))}
        onNext={() => setStep((s) => (s < 3 ? ((s + 1) as 2 | 3) : s))}
        onSave={handleSave}
      />

      <ConfirmActionDialog
        open={showRegradeConfirm}
        title="রেজাল্ট আবার ক্যালকুলেট হবে"
        message={regradeMessage}
        confirmLabel="সেভ করুন"
        isLoading={isSaving}
        onClose={() => setShowRegradeConfirm(false)}
        onConfirm={() => {
          setShowRegradeConfirm(false);
          void handleSave(true);
        }}
      />
    </div>
  );
}
