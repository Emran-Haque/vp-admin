"use client";

import { negativeMarkProblem, type NegativeMode } from "@/lib/negative-mark";

const MODES: { key: NegativeMode; label: string }[] = [
  { key: "flat", label: "প্রতি ভুলে নির্দিষ্ট" },
  { key: "percentage", label: "প্রশ্নের নম্বরের %" },
];

/** Negative marking for a routine exam: fixed per wrong answer, or a percent
 *  of each question's own marks (25% → 0.25 on 1 mark, 0.50 on 2 marks). */
export default function NegativeMarkFields({
  mode,
  flat,
  percentage,
  onModeChange,
  onFlatChange,
  onPercentageChange,
  fieldClass,
}: {
  mode: NegativeMode;
  flat: string;
  percentage: string;
  onModeChange: (mode: NegativeMode) => void;
  onFlatChange: (value: string) => void;
  onPercentageChange: (value: string) => void;
  fieldClass: string;
}) {
  const problem = negativeMarkProblem(mode, mode === "percentage" ? percentage : flat);
  return (
    <div className="rounded-xl border border-slate-800 p-3">
      <label className="mb-1.5 block text-xs font-semibold text-slate-400">নেগেটিভ মার্ক</label>
      <div className="mb-2 flex gap-2">
        {MODES.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onModeChange(item.key)}
            className={`flex-1 rounded-lg border px-3 py-2 text-xs font-bold transition ${
              mode === item.key
                ? "border-cyan-500 bg-cyan-500/10 text-cyan-100"
                : "border-slate-700 text-slate-400 hover:bg-white/5"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {mode === "percentage" ? (
        <input
          className={fieldClass}
          type="number"
          min="0"
          step="1"
          value={percentage}
          onChange={(e) => onPercentageChange(e.target.value)}
        />
      ) : (
        <input
          className={fieldClass}
          type="number"
          min="0"
          step="0.01"
          value={flat}
          onChange={(e) => onFlatChange(e.target.value)}
        />
      )}
      <p className="mt-1.5 text-xs text-slate-500">
        {mode === "percentage"
          ? "25 দিলে ১ নম্বরের প্রশ্নে ভুলে ০.২৫ আর ২ নম্বরের প্রশ্নে ০.৫০ কাটা যাবে।"
          : "প্রশ্নের নম্বর যাই হোক, প্রতিটি ভুলে এই নম্বরটিই কাটা যাবে। ১ ও ২ নম্বরের প্রশ্ন মেশানো থাকলে শতাংশ বেছে নিন।"}
      </p>
      {problem ? (
        <p className="mt-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
