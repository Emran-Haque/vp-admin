"use client";

import { ClipboardList, Clock, Megaphone, Trophy } from "lucide-react";
import { useGetCoursesQuery } from "@/redux/api/coursesApi";
import { useGetCourseSubjectsQuery } from "@/redux/api/courseSubjectsApi";
import type { ExamBasicInfo, ExamStatus } from "./types";
import { negativeMarkProblem } from "@/lib/negative-mark";

type Props = {
  value: ExamBasicInfo;
  onChange: (value: ExamBasicInfo) => void;
  /** Creating has its own draft and publish buttons, so only editing picks a status. */
  showStatus?: boolean;
};

const statusOptions: { value: ExamStatus; label: string }[] = [
  { value: "draft", label: "ড্রাফট" },
  { value: "published", label: "পাবলিশড" },
];

const NEGATIVE_MODES: {
  key: ExamBasicInfo["negativeMode"];
  label: string;
  hint: string;
}[] = [
  { key: "flat", label: "স্থির নম্বর", hint: "সব প্রশ্নে সমান" },
  { key: "percentage", label: "শতাংশ", hint: "প্রশ্নের নম্বর অনুযায়ী" },
];

export default function StepBasicInfo({ value, onChange, showStatus = true }: Props) {
  const { data: coursesData, isLoading: coursesLoading } = useGetCoursesQuery();
  const courses = coursesData?.results ?? [];

  const { data: courseSubjectsData, isLoading: subjectsLoading } = useGetCourseSubjectsQuery(
    { course: Number(value.course) },
    { skip: !value.course }
  );
  const courseSubjects = courseSubjectsData?.results ?? [];

  const set = <K extends keyof ExamBasicInfo>(key: K, val: ExamBasicInfo[K]) => {
    onChange({ ...value, [key]: val });
  };

  const hasStart = Boolean(value.examDate && value.startTime);
  const hasDeadline = Boolean(value.deadline);
  const toBn = (s: string) => s.replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
  const fmtDeadline = (dt: string) => (dt ? toBn(dt.replace("T", " · ")) : "");
  const fmtDateTime = (dt: string) => (dt ? toBn(dt.replace("T", " · ")) : "");
  const hasResultSchedule = Boolean(value.resultPublishAt || value.leaderboardPublishAt);

  return (
    <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
      <div className="flex items-start gap-3.5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20">
          <ClipboardList size={24} className="text-blue-500" />
        </span>
        <div>
          <h2 className="text-xl font-bold leading-8 text-blue-50">পরীক্ষার বেসিক ইনফো</h2>
          <p className="mt-0.5 text-base text-slate-400">পরীক্ষার নাম, বিষয় আর সময় ঠিক করুন</p>
        </div>
      </div>

      <div className="pt-7">
        <label className="block pb-2 text-base font-medium text-blue-50">
          পরীক্ষার নাম<span className="text-red-600">*</span>
        </label>
        <input
          type="text"
          value={value.name}
          onChange={(e) => set("name", e.target.value)}
          placeholder="যেমন: বাংলা মডেল টেস্ট - ১"
          className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      <div className="pt-6">
        <label className="block pb-2 text-base font-medium text-blue-50">
          কোর্স<span className="text-red-600">*</span>
        </label>
        <select
          value={value.course}
          disabled={coursesLoading}
          onChange={(e) => {
            const courseId = e.target.value;
            const course = courses.find((item) => String(item.id) === courseId);
            onChange({
              ...value,
              course: courseId,
              subject: "",
              subjectName: "",
              maxAttempts: String(course?.default_mcq_attempts ?? 1),
              optionalEnabled: Boolean(course?.optional_enabled),
              optionalSubjects: course?.optional_subjects ?? [],
              optionalCommonMarks: course?.optional_common_marks ?? "80",
              optionalChoiceMarks: course?.optional_choice_marks ?? "20",
            });
          }}
          className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3.5 text-base text-blue-50 focus:outline-none disabled:cursor-wait disabled:opacity-60"
        >
          <option value="">{coursesLoading ? "কোর্স লোড হচ্ছে..." : "সিলেক্ট করুন"}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      {value.course && (courses.find((course) => String(course.id) === value.course)?.optional_enabled || value.optionalEnabled) && <div className="mt-6 space-y-3 rounded-xl border border-blue-500/30 bg-blue-500/5 p-4 text-blue-50">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={value.optionalEnabled} onChange={(e) => {
          // An exam added from the course page starts without the course's
          // subjects, so switching Optional on has to bring them in.
          const course = courses.find((item) => String(item.id) === value.course);
          const needsSubjects = e.target.checked && value.optionalSubjects.length === 0 && course?.optional_enabled;
          onChange({
            ...value,
            optionalEnabled: e.target.checked,
            ...(needsSubjects ? {
              optionalSubjects: course.optional_subjects,
              optionalCommonMarks: course.optional_common_marks,
              optionalChoiceMarks: course.optional_choice_marks,
            } : {}),
          });
        }} />এই পরীক্ষায় Optional বিষয় আছে</label>
        {value.optionalEnabled && <><p className="text-sm text-slate-300">Common অংশে {value.optionalCommonMarks} নম্বর, আর প্রতিটি Optional বিষয়ে {value.optionalChoiceMarks} নম্বর। শিক্ষার্থী যেকোনো একটি Optional বিষয় বেছে নেবে।</p>
          <p className="text-sm text-slate-300">{value.optionalSubjects.join(" · ")}</p>
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Common অংশের নম্বর<input type="number" min="0.01" step="0.01" value={value.optionalCommonMarks} onChange={(e) => set("optionalCommonMarks", e.target.value)} className="mt-1 w-full rounded-lg bg-slate-800 p-2" /></label><label className="text-sm">প্রতিটি Optional বিষয়ের নম্বর<input type="number" min="0.01" step="0.01" value={value.optionalChoiceMarks} onChange={(e) => set("optionalChoiceMarks", e.target.value)} className="mt-1 w-full rounded-lg bg-slate-800 p-2" /></label></div>
        </>}
      </div>}

      <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-3">
        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">
            বিষয়<span className="text-red-600">*</span>
          </label>
          <select
            value={value.subject}
            disabled={!value.course || subjectsLoading}
            onChange={(e) => {
              const id = e.target.value;
              const name = courseSubjects.find((s) => String(s.id) === id)?.name ?? "";
              onChange({ ...value, subject: id, subjectName: name });
            }}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3.5 text-base text-blue-50 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">{subjectsLoading ? "বিষয় লোড হচ্ছে..." : "সিলেক্ট করুন"}</option>
            {courseSubjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-sm text-slate-400">
            {subjectsLoading
              ? "বিষয়ের তালিকা লোড হচ্ছে..."
              : value.course
                ? "সিলেক্ট করা কোর্সের বিষয়গুলো"
                : "আগে কোর্স সিলেক্ট করুন"}
          </p>
        </div>

        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">
            সময় (মিনিট)<span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <Clock size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="number"
              value={value.duration}
              onChange={(e) => set("duration", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 py-3 pl-10 pr-4 text-base text-blue-50 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">মোট প্রশ্ন</label>
          <input
            type="number"
            value={value.totalQuestions}
            onChange={(e) => set("totalQuestions", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
          />
        </div>

        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">পাস মার্ক (%)</label>
          <input
            type="number"
            value={value.passMark}
            onChange={(e) => set("passMark", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
          />
        </div>

        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">
            সর্বোচ্চ পরীক্ষার সুযোগ
          </label>
          <input
            type="number"
            min="1"
            max="20"
            step="1"
            value={value.maxAttempts}
            onChange={(e) => set("maxAttempts", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
          />
          <p className="mt-1.5 text-sm text-slate-400">
            প্রথমবারের ফলই লিডারবোর্ডে থাকবে। বাড়ালে যোগ্য শিক্ষার্থীরা নোটিফিকেশন পাবে।
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">
            প্রতি প্রশ্নের ডিফল্ট নম্বর
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={value.marksPerQuestion}
            onChange={(e) => set("marksPerQuestion", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
          />
          <p className="mt-1.5 text-sm text-slate-400">
            নতুন প্রশ্ন এই নম্বর নিয়েই অ্যাড হবে। আলাদা নম্বরের প্রশ্ন (যেমন চবি C ইউনিটে ২ নম্বরের
            প্রশ্ন) পরের ধাপে প্রতিটি প্রশ্নে আলাদা করে দেওয়া যাবে।
          </p>
        </div>

        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">
            নেগেটিভ মার্কিং পদ্ধতি
          </label>
          <div className="flex gap-2.5">
            {NEGATIVE_MODES.map((mode) => {
              const isActive = value.negativeMode === mode.key;
              return (
                <button
                  key={mode.key}
                  type="button"
                  onClick={() => set("negativeMode", mode.key)}
                  className={`flex-1 cursor-pointer rounded-xl border px-3.5 py-3 text-left text-sm font-semibold transition ${
                    isActive
                      ? "border-blue-500 bg-blue-500/10 text-blue-50"
                      : "border-slate-800 bg-gray-800 text-slate-400 hover:bg-white/5"
                  }`}
                >
                  {mode.label}
                  <span className="mt-0.5 block text-xs font-normal text-slate-400">
                    {mode.hint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
        {value.negativeMode === "percentage" ? (
          <div>
            <label className="block pb-2 text-base font-medium text-blue-50">
              নেগেটিভ মার্ক (প্রশ্নের নম্বরের %)
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={value.negativePercentage}
              onChange={(e) => set("negativePercentage", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
            />
            <p className="mt-1.5 text-sm text-slate-400">
              চবি C ইউনিটের নিয়ম: ২৫% — ১ নম্বরের প্রশ্নে ভুল হলে ০.২৫ এবং ২ নম্বরের প্রশ্নে ভুল
              হলে ০.৫০ কাটা যাবে। 0 দিলে নেগেটিভ মার্কিং থাকবে না।
            </p>
            {negativeMarkProblem("percentage", value.negativePercentage) ? (
              <p className="mt-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">
                {negativeMarkProblem("percentage", value.negativePercentage)}
              </p>
            ) : null}
          </div>
        ) : (
          <div>
            <label className="block pb-2 text-base font-medium text-blue-50">
              নেগেটিভ মার্ক (প্রতি ভুলে)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={value.negativeMark}
              onChange={(e) => set("negativeMark", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
            />
            <p className="mt-1.5 text-sm text-slate-400">
              প্রশ্নের নম্বর যাই হোক, প্রতিটি ভুল উত্তরে এই নম্বরটিই কাটা যাবে। 0 দিলে নেগেটিভ
              মার্কিং থাকবে না।
            </p>
          </div>
        )}

        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">পরীক্ষার তারিখ</label>
          <input
            type="date"
            value={value.examDate}
            onChange={(e) => set("examDate", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">শুরু সময়</label>
          <input
            type="time"
            value={value.startTime}
            onChange={(e) => set("startTime", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
          />
        </div>

        <div>
          <label className="block pb-2 text-base font-medium text-blue-50">শেষ সময় / ডেডলাইন (অপশনাল)</label>
          <input
            type="datetime-local"
            value={value.deadline}
            onChange={(e) => set("deadline", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
          />
          <p className="mt-1.5 text-sm text-slate-400">এই সময়ে পরীক্ষা সবার জন্য বন্ধ হয়ে যাবে। খালি রাখলে কোনো ডেডলাইন থাকবে না।</p>
        </div>
      </div>

      <div
        className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
          hasDeadline || hasStart
            ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-100"
            : "border-slate-700 bg-gray-800/40 text-slate-300"
        }`}
      >
        <div className="flex items-start gap-2.5">
          <Clock size={16} className="mt-0.5 shrink-0" />
          {hasDeadline || hasStart ? (
            <div className="leading-6">
              <p className="m-0">
                <span className="font-semibold">খোলা:</span>{" "}
                {hasStart ? `${toBn(value.examDate)} · ${toBn(value.startTime)}` : "পাবলিশের সাথে সাথেই"}
                {"  ·  "}
                <span className="font-semibold">বন্ধ:</span>{" "}
                {hasDeadline ? fmtDeadline(value.deadline) : "ডেডলাইন নেই"}
              </p>
              <p className="m-0 mt-1 text-cyan-100/80">
                শিক্ষার্থী পরীক্ষা শুরুর পর {toBn(value.duration || "0")} মিনিট সময় পাবে — তবে ডেডলাইন পার হলে পরীক্ষা তখনই বন্ধ হয়ে যাবে (তখন কম সময় পাবে)।
              </p>
            </div>
          ) : (
            <p className="m-0 leading-6">
              <span className="font-semibold">সময় সেট করা হয়নি।</span> পাবলিশ করার পর পরীক্ষাটা যেকোনো সময় খোলা থাকবে। নির্দিষ্ট সময়ে বাঁধতে চাইলে শুরুর সময় বা ডেডলাইন দিন।
            </p>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-800 bg-gray-800/40 p-5">
        <p className="text-base font-semibold text-blue-50">রেজাল্ট ও লিডারবোর্ড পাবলিশের সময়</p>
        <p className="mt-0.5 text-sm text-slate-400">রেজাল্ট আর লিডারবোর্ড কখন শিক্ষার্থীরা দেখতে পাবে সেটা ঠিক করুন</p>

        <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label className="flex items-center gap-1.5 pb-2 text-base font-medium text-blue-50">
              <Megaphone size={16} className="text-cyan-500" />
              রেজাল্ট পাবলিশের সময়
            </label>
            <input
              type="datetime-local"
              value={value.resultPublishAt}
              onChange={(e) => set("resultPublishAt", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
            />
            <p className="mt-1.5 text-sm text-slate-400">খালি রাখলে রেজাল্ট ম্যানুয়ালি পাবলিশ করতে হবে</p>
          </div>

          <div>
            <label className="flex items-center gap-1.5 pb-2 text-base font-medium text-blue-50">
              <Trophy size={16} className="text-amber-500" />
              লিডারবোর্ড পাবলিশের সময়
            </label>
            <input
              type="datetime-local"
              value={value.leaderboardPublishAt}
              onChange={(e) => set("leaderboardPublishAt", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70 [&::-webkit-calendar-picker-indicator]:hover:opacity-100"
            />
            <p className="mt-1.5 text-sm text-slate-400">খালি রাখলে রেজাল্টের সাথেই লিডারবোর্ড দেখা যাবে</p>
          </div>
        </div>

        <div
          className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
            hasResultSchedule
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
              : "border-slate-700 bg-gray-800/40 text-slate-300"
          }`}
        >
          {hasResultSchedule ? (
            <div className="grid gap-2 leading-6 sm:grid-cols-2">
              <p className="m-0">
                <span className="font-semibold">Result:</span>{" "}
                {value.resultPublishAt ? fmtDateTime(value.resultPublishAt) : "Manual publish"}
              </p>
              <p className="m-0">
                <span className="font-semibold">Leaderboard:</span>{" "}
                {value.leaderboardPublishAt
                  ? fmtDateTime(value.leaderboardPublishAt)
                  : "রেজাল্টের সাথে"}
              </p>
            </div>
          ) : (
            <p className="m-0 leading-6">
              <span className="font-semibold">ম্যানুয়াল রেজাল্ট মোড।</span> রেজাল্টের সময়
              না দিলে অ্যাডমিন থেকে ম্যানুয়ালি পাবলিশ করতে হবে।
            </p>
          )}
        </div>
      </div>

      <div className="pt-6">
        <label className="block pb-2 text-base font-medium text-blue-50">পরীক্ষার ডিসক্রিপশন</label>
        <textarea
          value={value.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="শিক্ষার্থীদের জন্য ছোট একটা নির্দেশনা..."
          rows={3}
          className="w-full resize-none rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      {showStatus && <div className="pt-6">
        <label className="block pb-2 text-base font-medium text-blue-50">পরীক্ষার স্ট্যাটাস</label>
        <div className="flex flex-wrap gap-2">
          {statusOptions.map(({ value: v, label }) => (
            <button
              key={v}
              type="button"
              onClick={() => set("status", v)}
              className={`rounded-xl border px-5 py-2.5 text-sm font-semibold ${
                value.status === v
                  ? "border-blue-500 bg-blue-500/10 text-blue-500"
                  : "border-slate-800 text-slate-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>}
    </section>
  );
}
