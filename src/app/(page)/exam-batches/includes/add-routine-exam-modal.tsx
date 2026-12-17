"use client";

import { useState } from "react";
import { AlertTriangle, CalendarClock, X } from "lucide-react";
import { useGetExamBatchQuery, useImportRoutineMutation, type ExamBatch } from "@/redux/api/examsApi";
import { combineDateTime, localDateTimeToIso } from "@/lib/exam-datetime";
import { extractErrorMessage } from "@/lib/api-error";
import { negativeMarkProblem, type NegativeMode } from "@/lib/negative-mark";
import NegativeMarkFields from "./negative-mark-fields";

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/40";

const dateClass = `${fieldClass} [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70`;

/** Manual single routine row: creates one scheduled (course-less) draft exam
 *  under the batch (0 questions), then hands off to the question editor. */
export default function AddRoutineExamModal({
  batchId,
  onClose,
  onAdded,
}: {
  batchId: number;
  onClose: () => void;
  onAdded: (batch: ExamBatch) => void;
}) {
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [deadline, setDeadline] = useState("");
  const [duration, setDuration] = useState("30");
  const [mark, setMark] = useState("1");
  const [numQuestions, setNumQuestions] = useState("30");
  // 25% of each question's own marks: 0.25 on 1 mark, 0.50 on 2 marks.
  const [negativeMode, setNegativeMode] = useState<NegativeMode>("percentage");
  const [negativeMark, setNegativeMark] = useState("0.25");
  const [negativePercentage, setNegativePercentage] = useState("25");
  // On by default when the batch has Optional; the admin can untick it.
  const [optionalChoice, setOptionalEnabled] = useState<boolean | null>(null);
  const { data: batch } = useGetExamBatchQuery(batchId);
  const optionalEnabled = optionalChoice ?? Boolean(batch?.optional_enabled);
  const [error, setError] = useState<string | null>(null);
  const [importRoutine, { isLoading }] = useImportRoutineMutation();

  const save = async () => {
    if (!title.trim()) return;
    const negativeProblem = negativeMarkProblem(
      negativeMode,
      negativeMode === "percentage" ? negativePercentage : negativeMark,
    );
    if (negativeProblem) {
      setError(negativeProblem);
      return;
    }
    setError(null);
    try {
      const { batch } = await importRoutine({
        batchId,
        publish: false,
        exams: [
          {
            title: title.trim(),
            optional_enabled: optionalEnabled,
            subject_label: subject.trim(),
            exam_date: date || null,
            start_time: date && startTime ? combineDateTime(date, startTime) ?? null : null,
            end_time: deadline ? localDateTimeToIso(deadline) ?? null : null,
            duration_minutes: Number(duration) || 30,
            marks_per_question: mark || "1",
            planned_questions: Number(numQuestions) || 0,
            negative_marking_mode: negativeMode,
            negative_mark_per_wrong: negativeMark || "0",
            negative_mark_percentage: negativePercentage || "0",
            questions: [],
          },
        ],
      }).unwrap();
      onAdded(batch);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-bold text-blue-50">
            <CalendarClock size={18} className="text-cyan-400" /> রুটিনে নতুন পরীক্ষা
          </h3>
          <button type="button" onClick={onClose} className="grid size-8 place-items-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-6">
          {error ? (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-500" />
              <p className="text-xs text-red-400">{error}</p>
            </div>
          ) : null}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">পরীক্ষার নাম *</label>
            <input className={fieldClass} placeholder="যেমন: মডেল টেস্ট - ১" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">বিষয়</label>
            <input className={fieldClass} placeholder="যেমন: পদার্থবিজ্ঞান" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          {batch?.optional_enabled && (
            <label className="flex items-center gap-2 rounded-xl border border-slate-700 p-3 text-sm text-blue-50">
              <input type="checkbox" checked={optionalEnabled} onChange={(event) => setOptionalEnabled(event.target.checked)} />
              এই পরীক্ষায় Optional বিষয় থাকবে ({batch.optional_common_marks} + {batch.optional_choice_marks} নম্বর)
            </label>
          )}
          <div className="grid grid-cols-2 gap-2 max-[520px]:grid-cols-1">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">তারিখ</label>
              <input className={dateClass} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">শুরু সময়</label>
              <input className={dateClass} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 max-[520px]:grid-cols-1">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">শেষ সময় / ডেডলাইন</label>
              <input className={dateClass} type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">সময় (মিনিট)</label>
              <input className={fieldClass} type="number" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 max-[520px]:grid-cols-1">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">প্রশ্ন সংখ্যা</label>
              <input className={fieldClass} type="number" value={numQuestions} onChange={(e) => setNumQuestions(e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">প্রতি প্রশ্নের নম্বর</label>
              <input className={fieldClass} type="number" step="0.01" value={mark} onChange={(e) => setMark(e.target.value)} />
            </div>
          </div>
          <NegativeMarkFields
            mode={negativeMode}
            flat={negativeMark}
            percentage={negativePercentage}
            onModeChange={setNegativeMode}
            onFlatChange={setNegativeMark}
            onPercentageChange={setNegativePercentage}
            fieldClass={fieldClass}
          />
          <p className="text-xs text-slate-500">
            সংরক্ষণের পর রুটিনের সারি থেকে &quot;প্রশ্ন যোগ করুন&quot; চেপে প্রশ্ন (ম্যানুয়ালি বা CSV) যোগ করে প্রকাশ করুন।
          </p>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-800 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/5">
            বাতিল
          </button>
          <button
            type="button"
            onClick={save}
            disabled={isLoading || !title.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            {isLoading ? "সংরক্ষণ হচ্ছে…" : "যোগ করুন"}
          </button>
        </div>
      </div>
    </div>
  );
}
