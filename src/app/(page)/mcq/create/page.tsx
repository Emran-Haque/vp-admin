"use client";

import { useState } from "react";
import WizardHeader from "./includes/wizard-header";
import StepBasicInfo from "./includes/step-basic-info";
import StepQuestions from "./includes/step-questions";
import StepReview from "./includes/step-review";
import ExamSummary from "./includes/exam-summary";
import { tallyExamPaper } from "./includes/marks";
import { optionalPaperOf, optionalPaperProblems } from "./includes/sections";
import TipsBox from "./includes/tips-box";
import WizardFooter from "./includes/wizard-footer";
import {
  useCreateExamMutation,
  useAddExamQuestionsMutation,
  useUpdateQuestionImageMutation,
  usePublishExamMutation,
  usePublishExamResultMutation,
} from "@/redux/api/examsApi";
import { combineDateTime, localDateTimeToIso } from "@/lib/exam-datetime";
import { extractErrorMessage } from "@/lib/api-error";
import type { ExamBasicInfo, Question } from "./includes/types";

const emptyBasicInfo: ExamBasicInfo = {
  optionalEnabled: false,
  optionalSubjects: [],
  optionalCommonMarks: "80",
  optionalChoiceMarks: "20",
  name: "",
  course: "",
  subject: "",
  subjectName: "",
  duration: "30",
  totalQuestions: "30",
  passMark: "40",
  maxAttempts: "1",
  marksPerQuestion: "1",
  negativeMode: "percentage",
  negativeMark: "0.25",
  negativePercentage: "25",
  examDate: "",
  startTime: "",
  deadline: "",
  resultPublishAt: "",
  leaderboardPublishAt: "",
  description: "",
  status: "draft",
};

const optionLetters = ["A", "B", "C", "D"] as const;

export default function Page() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [basicInfo, setBasicInfo] = useState<ExamBasicInfo>(emptyBasicInfo);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [saved, setSaved] = useState<"draft" | "published" | null>(null);
  // Set when the exam was created but a later step failed. Trying again here
  // would create a second copy, so the admin is sent to the edit page instead.
  const [unfinishedExamId, setUnfinishedExamId] = useState<number | null>(null);
  const marksTally = tallyExamPaper(questions, basicInfo);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const [createExam] = useCreateExamMutation();
  const [addExamQuestions] = useAddExamQuestionsMutation();
  const [updateQuestionImage] = useUpdateQuestionImageMutation();
  const [publishExam] = usePublishExamMutation();
  const [publishExamResult] = usePublishExamResultMutation();

  /** The save buttons sit below every question, the message above them all. */
  const refuse = (message: string) => {
    setPublishError(message);
    requestAnimationFrame(() =>
      document.getElementById("publish-error")?.scrollIntoView({ block: "center" }),
    );
  };

  const handleSave = async (publish: boolean) => {
    setIsPublishing(true);
    setPublishError(null);

    const maxAttempts = Number(basicInfo.maxAttempts);
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 20) {
      refuse("পরীক্ষার সুযোগ ১ থেকে ২০-এর মধ্যে একটি পূর্ণ সংখ্যা হতে হবে।");
      setIsPublishing(false);
      return;
    }

    if (publish && questions.length === 0) {
      refuse("প্রশ্ন ছাড়া পরীক্ষা পাবলিশ করা যাবে না। আগে প্রশ্ন অ্যাড করুন, অথবা ড্রাফট হিসেবে সেভ করুন।");
      setIsPublishing(false);
      return;
    }

    // The exam is created before its questions are sent, so anything the server
    // would refuse has to stop here: a refusal halfway loses the typed paper.
    const incomplete = questions.findIndex(
      (q) => !q.text.trim() || q.options.some((option) => !option.trim()),
    );
    if (incomplete !== -1) {
      // Counted the way the question list shows it: within its own part.
      const section = questions[incomplete].optionalSubject ?? "";
      const name = basicInfo.optionalEnabled
        ? `${section || "Common"} · প্রশ্ন #${questions
            .slice(0, incomplete + 1)
            .filter((q) => (q.optionalSubject ?? "") === section).length}`
        : `প্রশ্ন #${incomplete + 1}`;
      refuse(`${name}: লেখা বা অপশন ফাঁকা আছে। প্রশ্নটি পূরণ করুন, অথবা মুছে দিন।`);
      setIsPublishing(false);
      return;
    }

    const paper = optionalPaperOf(basicInfo);
    if (publish && paper) {
      const problems = optionalPaperProblems(questions, paper, basicInfo.marksPerQuestion || "1");
      if (problems.length > 0) {
        refuse("Optional পরীক্ষার নম্বর মেলেনি, তাই পাবলিশ করা যায়নি। নিচের তালিকা দেখে ঠিক করুন, অথবা ড্রাফট হিসেবে সেভ করুন।");
        setIsPublishing(false);
        return;
      }
    }

    const durationMinutes = Number(basicInfo.duration) || 0;
    const startDateTime = combineDateTime(basicInfo.examDate, basicInfo.startTime);
    // Deadline is set independently of duration; the backend caps each student's
    // attempt at this time (start near it → less time).
    const endDateTime = localDateTimeToIso(basicInfo.deadline);

    let exam;
    try {
      exam = await createExam({
        course: Number(basicInfo.course),
        title: basicInfo.name,
        optional_enabled: basicInfo.optionalEnabled,
        optional_subjects: basicInfo.optionalSubjects,
        optional_common_marks: basicInfo.optionalCommonMarks,
        optional_choice_marks: basicInfo.optionalChoiceMarks,
        subject: basicInfo.subject ? Number(basicInfo.subject) : undefined,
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
        // Published below, once the questions are in.
        status: "draft",
      }).unwrap();
    } catch (err) {
      console.error("Failed to create exam:", err);
      refuse(`পরীক্ষা তৈরি করা যায়নি: ${extractErrorMessage(err)}`);
      setIsPublishing(false);
      return;
    }

    // One request for the whole paper. Sending them one by one made the server
    // re-grade every submitted attempt once per question, which a 100-question
    // C-unit paper turns into 100 full regrades.
    if (questions.length > 0) {
      try {
        const createdQuestions = await addExamQuestions({
          examId: exam.id,
          questions: questions.map((q, i) => ({
            question_text: q.text,
            image_alt_text: q.imageAltText,
            option_a: q.options[0] ?? "",
            option_b: q.options[1] ?? "",
            option_c: q.options[2] ?? "",
            option_d: q.options[3] ?? "",
            correct_option: optionLetters[q.correctIndex ?? 0],
            explanation: q.explanation,
            optional_subject: basicInfo.optionalEnabled ? (q.optionalSubject ?? "") : "",
            // Omitted when blank, so the server applies the exam default.
            ...(q.marks.trim() ? { marks: q.marks.trim() } : {}),
            order: i + 1,
          })),
        }).unwrap();

        // Keep the paper itself as one fast bulk request. Only questions that
        // actually carry an image need a second multipart request.
        for (let i = 0; i < questions.length; i++) {
          const file = questions[i].imageFile;
          const savedQuestion = createdQuestions[i];
          if (!file || !savedQuestion) continue;
          await updateQuestionImage({
            id: savedQuestion.id,
            file,
            altText: questions[i].imageAltText,
          }).unwrap();
        }
      } catch (err) {
        console.error("Failed to add questions:", err);
        refuse(`প্রশ্ন অ্যাড করা যায়নি: ${extractErrorMessage(err)}`);
        setUnfinishedExamId(exam.id);
        setIsPublishing(false);
        return;
      }
    }

    if (publish) {
      try {
        await publishExam(exam.id).unwrap();
      } catch (err) {
        console.error("Failed to publish exam:", err);
        refuse(`পরীক্ষা পাবলিশ করা যায়নি: ${extractErrorMessage(err)}`);
        setUnfinishedExamId(exam.id);
        setIsPublishing(false);
        return;
      }
    }

    const resultPublishAt = localDateTimeToIso(basicInfo.resultPublishAt);
    const leaderboardPublishAt = localDateTimeToIso(basicInfo.leaderboardPublishAt);

    if (resultPublishAt || leaderboardPublishAt) {
      try {
        await publishExamResult({
          id: exam.id,
          data: {
            ...(resultPublishAt ? { result_publish_at: resultPublishAt } : {}),
            ...(leaderboardPublishAt ? { leaderboard_publish_at: leaderboardPublishAt } : {}),
          },
        }).unwrap();
      } catch (err) {
        console.error("Failed to schedule result/leaderboard publish:", err);
        refuse(`রেজাল্ট/লিডারবোর্ড পাবলিশের শিডিউল সেট করা যায়নি: ${extractErrorMessage(err)}`);
        setUnfinishedExamId(exam.id);
        setIsPublishing(false);
        return;
      }
    }

    setSaved(publish ? "published" : "draft");
    setIsPublishing(false);
  };

  return (
    <div className="flex flex-col gap-7">
      <WizardHeader
        step={step}
        status={saved ?? "draft"}
        onStepChange={saved || unfinishedExamId || isPublishing ? undefined : setStep}
      />

      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-7">
          {step === 1 && <StepBasicInfo value={basicInfo} onChange={setBasicInfo} showStatus={false} />}
          {step === 2 && (
            <StepQuestions
              questions={questions}
              paper={optionalPaperOf(basicInfo)}
              defaultMarks={basicInfo.marksPerQuestion || "1"}
              onChange={setQuestions}
            />
          )}
          {step === 3 && (
            <StepReview
              basicInfo={basicInfo}
              questions={questions}
              published={saved === "published"}
              savedAsDraft={saved === "draft"}
              unfinishedExamId={unfinishedExamId}
              isPublishing={isPublishing}
              error={publishError}
            />
          )}
        </div>

        {!saved && (
          <div className="flex flex-col gap-6">
            <ExamSummary
            value={basicInfo}
            questionCount={marksTally.questionCount}
            totalMarks={marksTally.total}
            marksSummary={marksTally.summary}
          />
            <TipsBox step={step} />
          </div>
        )}
      </div>

      <WizardFooter
        step={step}
        published={saved !== null || unfinishedExamId !== null}
        isPublishing={isPublishing}
        onPrev={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : s))}
        onNext={() => setStep((s) => (s < 3 ? ((s + 1) as 2 | 3) : s))}
        onSaveDraft={() => void handleSave(false)}
        onPublish={() => void handleSave(true)}
      />
    </div>
  );
}
