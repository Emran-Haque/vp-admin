import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatMarks } from "@/lib/marks";
import CsvImportButton from "./csv-import-button";
import CsvSampleButton from "./csv-sample";
import { COMMON, type PaperSection } from "./sections";
import type { Question } from "./types";

type Props = {
  sections: PaperSection[];
  activeKey: string;
  onSelect: (key: string) => void;
  onImport: (key: string, questions: Question[]) => void;
  onImportErrors: (errors: string[]) => void;
};

function MarksStatus({ section }: { section: PaperSection }) {
  if (!section.isKnown) {
    return (
      <span className="flex items-center gap-1.5 text-sm font-semibold text-red-400">
        <AlertTriangle size={14} /> এই বিষয়টি পরীক্ষায় নেই
      </span>
    );
  }
  const progress = `${formatMarks(section.marks)} / ${formatMarks(section.target)} নম্বর`;
  if (section.remaining === 0) {
    return (
      <span className="flex items-center gap-1.5 text-sm font-semibold text-emerald-400">
        <CheckCircle2 size={14} /> {progress}
      </span>
    );
  }
  return (
    <span className={`text-sm font-semibold ${section.remaining < 0 ? "text-red-400" : "text-amber-300"}`}>
      {progress} ·{" "}
      {section.remaining < 0
        ? `${formatMarks(-section.remaining)} বেশি`
        : `আরও ${formatMarks(section.remaining)} লাগবে`}
    </span>
  );
}

/** One row per part of an Optional paper, each with its own CSV upload. */
export default function OptionalSections({ sections, activeKey, onSelect, onImport, onImportErrors }: Props) {
  return (
    <section className="rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-blue-50">প্রশ্নের অংশ</h2>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            যে অংশের পাশে CSV আপলোড করবেন, প্রশ্নগুলো সেই অংশেই যোগ হবে। সব অংশের CSV ফরম্যাট একই। প্রশ্ন দেখতে অংশের নামে চাপুন।
          </p>
        </div>
        <CsvSampleButton className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700/60 px-3.5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5" />
      </div>

      <ul className="mt-4 flex flex-col gap-2.5">
        {sections.map((section) => {
          const isActive = section.key === activeKey;
          return (
            <li
              key={section.key}
              className={`flex flex-wrap items-center gap-3 rounded-2xl border p-2.5 ${
                isActive ? "border-cyan-500/40 bg-cyan-500/15" : "border-slate-800 bg-gray-800/40"
              }`}
            >
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelect(section.key)}
                className="flex min-w-56 flex-1 cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl px-2 py-1.5 text-left hover:bg-white/5"
              >
                <span>
                  <span className="block text-base font-semibold text-blue-50">
                    {section.label}
                    <span className="ml-1.5 text-sm font-normal text-slate-400">
                      {section.key === COMMON ? "(সবার জন্য)" : "(Optional)"}
                    </span>
                  </span>
                  <span className="text-sm text-slate-400">{section.readyCount} টি প্রশ্ন</span>
                </span>
                <MarksStatus section={section} />
              </button>
              {section.isKnown && (
                <CsvImportButton
                  onImport={(questions) => onImport(section.key, questions)}
                  onErrors={onImportErrors}
                  inputLabel={`${section.label} অংশের CSV আপলোড করুন`}
                  className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-600 px-3.5 py-2.5 text-sm font-semibold text-slate-100 hover:bg-white/5"
                />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
