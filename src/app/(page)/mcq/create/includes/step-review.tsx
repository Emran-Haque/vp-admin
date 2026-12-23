import Link from "next/link";
import { Eye, ListChecks, AlertTriangle, CheckCircle2, Megaphone, Trophy, Clock, CalendarClock } from "lucide-react";
import { optionalPaperOf, optionalPaperProblems } from "./sections";
import { tallyExamPaper } from "./marks";
import { negativeMarkLabel } from "@/lib/negative-mark";
import type { ExamBasicInfo, Question } from "./types";
import { adminRoutes } from "@/lib/admin-routes";

function formatLocalDateTime(value: string): string {
  if (!value) return "ম্যানুয়ালি পাবলিশ করতে হবে";
  const [date, time] = value.split("T");
  return time ? `${date} ${time}` : date;
}

const optionLabels = ["ক", "খ", "গ", "ঘ"];

type Props = {
  basicInfo: ExamBasicInfo;
  questions: Question[];
  published: boolean;
  savedAsDraft?: boolean;
  /** Created, but a later step failed: finish it on the edit page. */
  unfinishedExamId?: number | null;
  isPublishing?: boolean;
  error?: string | null;
};

export default function StepReview({ basicInfo, questions, published, savedAsDraft, unfinishedExamId, isPublishing, error }: Props) {
  const studentPaper = tallyExamPaper(questions, basicInfo);
  const previewStats: { label: string; value: string }[] = [
    { label: "বিষয়", value: basicInfo.subjectName || "—" },
    { label: "সময়", value: basicInfo.duration ? `${basicInfo.duration} মিনিট` : "—" },
    // Optional paper: a student answers Common + one subject, not every
    // question added, so the count and full marks are per student.
    basicInfo.optionalEnabled
      ? {
          label: "শিক্ষার্থী পাবে",
          value: `${studentPaper.questionCount} টি প্রশ্ন · ${studentPaper.total} নম্বর`,
        }
      : { label: "প্রশ্ন", value: `${questions.length} টি` },
    { label: "পরীক্ষার সুযোগ", value: `${basicInfo.maxAttempts || "1"} বার` },
    {
      label: "নেগেটিভ",
      value: negativeMarkLabel(basicInfo.negativeMode, basicInfo.negativeMark, basicInfo.negativePercentage),
    },
  ];

  if (published || savedAsDraft) {
    return (
      <section className="flex flex-col items-center gap-3 rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-10 text-center shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <CheckCircle2 size={48} className="text-emerald-500" />
        <p className="text-xl font-bold text-blue-50">{published ? "পরীক্ষাটি পাবলিশ হয়ে গেছে!" : "পরীক্ষাটি ড্রাফট হিসেবে সেভ হয়েছে"}</p>
        <p className="text-sm text-slate-400">&quot;{basicInfo.name || "নতুন পরীক্ষা"}&quot; {published ? "এখন শিক্ষার্থীরা দেখতে পাবে।" : "শিক্ষার্থীরা এখনো দেখতে পাবে না। পাবলিশ করতে পরীক্ষাটি এডিট করে স্ট্যাটাস বদলে দিন।"}</p>
        <Link
          href="/mcq"
          className="mt-2 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 px-6 py-3 text-base font-semibold text-white"
        >
          পরীক্ষার লিস্টে ফিরে যান
        </Link>
      </section>
    );
  }

  const paper = optionalPaperOf(basicInfo);
  const problems = paper
    ? optionalPaperProblems(questions, paper, basicInfo.marksPerQuestion || "1")
    : [];

  return (
    <div className="flex flex-col gap-6">
      {basicInfo.optionalEnabled && (
        <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 text-sm text-cyan-100">
          শিক্ষার্থী Common অংশে {basicInfo.optionalCommonMarks} নম্বর এবং নিজের বেছে নেওয়া একটি Optional বিষয়ে {basicInfo.optionalChoiceMarks} নম্বরের প্রশ্ন পাবে। নিচে সব বিষয়ের প্রশ্ন একসঙ্গে দেখানো হয়েছে।
        </div>
      )}
      {problems.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm text-amber-300">
          <AlertTriangle size={20} className="mt-0.5 shrink-0" />
          <div>
            <p className="font-bold">পাবলিশ করার আগে এগুলো ঠিক করুন</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              {problems.map((problem) => <li key={problem}>{problem}</li>)}
            </ul>
          </div>
        </div>
      )}
      {isPublishing && (
        <p className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-center text-sm text-slate-400">
          সেভ হচ্ছে…
        </p>
      )}

      {error && (
        <div id="publish-error" role="alert" className="flex items-start gap-3 rounded-2xl border border-red-500/30 bg-red-500/5 p-5">
          <AlertTriangle size={20} className="mt-0.5 shrink-0 text-red-500" />
          <div className="text-sm text-red-500">
            <p>{error}</p>
            {unfinishedExamId && (
              <p className="mt-2 text-slate-300">
                পরীক্ষাটি তৈরি হয়ে গেছে, তাই নতুন করে বানাবেন না।{" "}
                <Link href={adminRoutes.examEdit(unfinishedExamId)} className="font-bold text-blue-400 underline">
                  এডিট পেজে গিয়ে বাকিটা ঠিক করুন
                </Link>
              </p>
            )}
          </div>
        </div>
      )}

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <div className="flex items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20">
            <Eye size={24} className="text-cyan-500" />
          </span>
          <div>
            <h2 className="text-xl font-bold leading-8 text-blue-50">পরীক্ষার প্রিভিউ</h2>
            <p className="mt-0.5 text-base text-slate-400">পাবলিশ করার আগে সব কিছু চেক করে নিন</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-5">
          {previewStats.map(({ label, value }) => (
            <div key={label} className="rounded-2xl border border-slate-800 bg-gray-900/40 p-3.5">
              <p className="text-sm text-slate-400">{label}</p>
              <p className="mt-0.5 text-lg font-semibold text-blue-50">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <p className="text-sm text-slate-400">পরীক্ষার নাম</p>
          <p className="mt-0.5 text-xl font-bold text-blue-50">{basicInfo.name || "—"}</p>
        </div>

        {basicInfo.description && <p className="mt-3 text-base text-slate-400">{basicInfo.description}</p>}

        <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-gray-900/40 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20">
              <CalendarClock size={16} className="text-blue-500" />
            </span>
            <div>
              <p className="text-sm text-slate-400">পরীক্ষা শুরু</p>
              <p className="mt-0.5 text-sm font-semibold text-blue-50">
                {basicInfo.examDate ? `${basicInfo.examDate} ${basicInfo.startTime || "—"}` : "—"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-gray-900/40 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/20">
              <Clock size={16} className="text-blue-500" />
            </span>
            <div>
              <p className="text-sm text-slate-400">ডেডলাইন</p>
              <p className="mt-0.5 text-sm font-semibold text-blue-50">
                {formatLocalDateTime(basicInfo.deadline)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-gray-900/40 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20">
              <Megaphone size={16} className="text-cyan-500" />
            </span>
            <div>
              <p className="text-sm text-slate-400">রেজাল্ট পাবলিশের সময়</p>
              <p className="mt-0.5 text-sm font-semibold text-blue-50">
                {formatLocalDateTime(basicInfo.resultPublishAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-gray-900/40 p-3.5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20">
              <Trophy size={16} className="text-amber-500" />
            </span>
            <div>
              <p className="text-sm text-slate-400">লিডারবোর্ড পাবলিশের সময়</p>
              <p className="mt-0.5 text-sm font-semibold text-blue-50">
                {formatLocalDateTime(basicInfo.leaderboardPublishAt)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <div className="flex items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20">
            <ListChecks size={24} className="text-cyan-500" />
          </span>
          <div>
            <h2 className="text-xl font-bold leading-8 text-blue-50">প্রশ্নসমূহ</h2>
            <p className="mt-0.5 text-base text-slate-400">
              {basicInfo.optionalEnabled
                ? `সব বিষয় মিলিয়ে ${questions.length} টি প্রশ্ন যোগ করা হয়েছে — শিক্ষার্থী পাবে ${studentPaper.questionCount} টি`
                : `${questions.length} টি প্রশ্ন`}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {questions.map((question, index) => (
            <div key={question.id} className="rounded-2xl border border-slate-800 bg-gray-900/30 p-4">
              <div className="flex items-start gap-3">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-gray-800 text-xs font-bold text-slate-400">
                  {index + 1}
                </span>
                <div><p className="text-base font-semibold text-blue-50">{question.text || "—"}</p>
                  {basicInfo.optionalEnabled && <span className="mt-1 inline-block rounded-full bg-cyan-500/10 px-2 py-0.5 text-xs text-cyan-200">{question.optionalSubject || "Common"}</span>}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 pl-10 sm:grid-cols-2">
                {question.options.map((option, i) => (
                  <div
                    key={i}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm ${
                      question.correctIndex === i
                        ? "bg-emerald-500/20 text-emerald-500"
                        : "text-blue-50"
                    }`}
                  >
                    <span className="font-semibold">{optionLabels[i]}.</span>
                    {option || "—"}
                  </div>
                ))}
              </div>

              {question.explanation && (
                <p className="mt-3 border-l-2 border-emerald-500 pl-3 text-sm text-slate-400">
                  <span className="font-semibold text-emerald-500">ব্যাখ্যা:</span> {question.explanation}
                </p>
              )}
            </div>
          ))}
          {questions.length === 0 && <p className="text-sm text-slate-400">কোনো প্রশ্ন অ্যাড করা হয়নি</p>}
        </div>
      </section>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-500" />
        <p className="text-sm text-amber-500">
          পাবলিশ করার সাথে সাথেই শিক্ষার্থীরা পরীক্ষাটা দেখতে পাবে। তাই সব প্রশ্ন আর সঠিক উত্তর ঠিক আছে কিনা দেখে নিন।
        </p>
      </div>
    </div>
  );
}
