"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import QuestionSidebar from "./question-sidebar";
import QuestionEditor from "./question-editor";
import CsvImportButton from "./csv-import-button";
import CsvSampleButton from "./csv-sample";
import OptionalSections from "./optional-sections";
import { tallyMarks } from "./marks";
import { addToSection, buildSections, COMMON, type OptionalPaper } from "./sections";
import type { Question } from "./types";

type Props = {
  questions: Question[];
  /** Set when the exam has Optional subjects: each part then gets its own list
   *  and CSV upload. Left out, the step is one plain list of questions. */
  paper?: OptionalPaper;
  /** The exam's default mark — what a question with no override is worth. */
  defaultMarks?: string;
  onChange: (questions: Question[]) => void;
  /** Questions a save refused, marked in the list. */
  problemIds?: ReadonlySet<string>;
  /** Opens this question (and its part); a new object each time, to reopen. */
  focus?: { id: string } | null;
};

const createQuestion = (): Question => ({
  id: crypto.randomUUID(),
  text: "",
  options: ["", "", "", ""],
  correctIndex: null,
  explanation: "",
  imageUrl: null,
  imageFile: null,
  imageAltText: "",
  removeImage: false,
  marks: "",
});

export default function StepQuestions({
  questions,
  paper,
  defaultMarks = "1",
  onChange,
  problemIds,
  focus,
}: Props) {
  // Opened straight onto a refused question (the save ran from another step),
  // start on it: a focus present at mount is never "new" below.
  const focusTarget = focus ? questions.find((question) => question.id === focus.id) : undefined;
  const [selectedId, setSelectedId] = useState<string | null>(focusTarget?.id ?? questions[0]?.id ?? null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [openSection, setOpenSection] = useState(
    paper && focusTarget ? focusTarget.optionalSubject ?? COMMON : COMMON,
  );
  const [lastImport, setLastImport] = useState<{ section: string; ids: string[] } | null>(null);

  const sections = paper ? buildSections(questions, paper, defaultMarks) : null;
  // Falls back to the first part when the open one is gone (subject changed).
  const active = sections ? sections.find((section) => section.key === openSection) ?? sections[0] : null;
  const visible = active ? active.questions : questions;

  // Only a new focus request moves the view; editing must not.
  const [seenFocus, setSeenFocus] = useState(focus);
  if (focus !== seenFocus) {
    setSeenFocus(focus);
    const target = focus ? questions.find((question) => question.id === focus.id) : undefined;
    if (target) {
      setSelectedId(target.id);
      if (paper) setOpenSection(target.optionalSubject ?? COMMON);
    }
  }

  const addQuestion = () => {
    const question = createQuestion();
    onChange(
      paper && active
        ? addToSection(questions, [question], active.key, paper)
        : [...questions, question],
    );
    setSelectedId(question.id);
  };

  const importQuestions = (imported: Question[]) => {
    onChange([...questions, ...imported]);
    setSelectedId(imported[0]?.id ?? selectedId);
  };

  const importIntoSection = (section: string, imported: Question[]) => {
    if (!paper) return;
    onChange(addToSection(questions, imported, section, paper));
    setOpenSection(section);
    setSelectedId(imported[0]?.id ?? null);
    setLastImport({ section, ids: imported.map((question) => question.id) });
  };

  // Saving gives questions new ids, after which the upload can no longer be
  // undone as one; the message goes away with it.
  const undoable = lastImport
    ? lastImport.ids.filter((id) => questions.some((question) => question.id === id))
    : [];

  const undoImport = () => {
    onChange(questions.filter((question) => !undoable.includes(question.id)));
    setSelectedId(null);
    setLastImport(null);
  };

  const openSectionList = (section: string) => {
    setOpenSection(section);
    setSelectedId(null);
  };

  const updateQuestion = (updated: Question) => {
    const section = updated.optionalSubject ?? COMMON;
    if (paper && active && section !== active.key) {
      // Moved to another part: take its place at the end there and follow it.
      onChange(addToSection(questions.filter((q) => q.id !== updated.id), [updated], section, paper));
      setOpenSection(section);
      setSelectedId(updated.id);
      return;
    }
    onChange(questions.map((q) => (q.id === updated.id ? updated : q)));
  };

  const deleteQuestion = (id: string) => {
    const next = questions.filter((q) => q.id !== id);
    onChange(next);
    if (selectedId === id) {
      setSelectedId(paper ? null : next[0]?.id ?? null);
    }
  };

  const selected =
    // Falls back to the first question when the open one is gone (deleted,
    // or saved and given its server id).
    visible.find((q) => q.id === selectedId) ?? visible[0] ?? null;
  const selectedIndex = visible.findIndex((q) => q.id === selected?.id);

  const tally = tallyMarks(questions, defaultMarks);

  const errorBanner = importErrors.length > 0 && (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-500" />
        <div>
          <p className="text-sm font-semibold text-amber-500">
            {importErrors.length} টি সারি CSV থেকে আনা যায়নি
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-sm text-slate-400">
            {importErrors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setImportErrors([])}
        className="shrink-0 text-slate-400 hover:text-slate-200"
      >
        <X size={16} />
      </button>
    </div>
  );

  if (sections && active) {
    const importedInto = sections.find((section) => section.key === lastImport?.section)?.label;
    return (
      <div className="flex flex-col gap-4">
        <OptionalSections
          sections={sections}
          activeKey={active.key}
          onSelect={openSectionList}
          onImport={importIntoSection}
          onImportErrors={setImportErrors}
        />
        {errorBanner}
        {undoable.length > 0 && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
              <CheckCircle2 size={16} className="shrink-0" />
              {importedInto} অংশে {undoable.length} টি প্রশ্ন যোগ হয়েছে
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={undoImport}
                className="cursor-pointer rounded-xl border border-slate-600 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-white/5"
              >
                আপলোড বাতিল করুন
              </button>
              <button
                type="button"
                aria-label="বার্তা বন্ধ করুন"
                onClick={() => setLastImport(null)}
                className="cursor-pointer text-slate-400 hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
        {selected ? (
          <div className="flex flex-col gap-6 lg:flex-row">
            <QuestionSidebar
              questions={visible}
              selectedId={selected.id}
              onSelect={setSelectedId}
              onAdd={addQuestion}
              onImport={importQuestions}
              onImportErrors={setImportErrors}
              defaultMarks={defaultMarks}
              sectionLabel={active.label}
              problemIds={problemIds}
            />
            <QuestionEditor
              key={selected.id}
              question={selected}
              index={selectedIndex}
              sectionLabel={active.label}
              defaultMarks={defaultMarks}
              optionalSubjects={paper?.subjects}
              onChange={updateQuestion}
              onDelete={() => deleteQuestion(selected.id)}
            />
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-800 p-10 text-center">
            <p className="text-base text-slate-400">{active.label} অংশে এখনো কোনো প্রশ্ন নেই।</p>
            <button
              type="button"
              onClick={addQuestion}
              className="mt-4 cursor-pointer rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white"
            >
              প্রশ্ন অ্যাড করুন
            </button>
          </div>
        )}
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {errorBanner}
        <section className="rounded-3xl border border-dashed border-slate-800 p-10 text-center">
          <p className="text-base text-slate-400">এখনো কোনো প্রশ্ন অ্যাড করা হয়নি।</p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={addQuestion}
              className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white"
            >
              প্রশ্ন অ্যাড করুন
            </button>
            <CsvImportButton
              onImport={importQuestions}
              onErrors={setImportErrors}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/5"
            />
            <CsvSampleButton className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700/60 px-5 py-2.5 text-sm font-semibold text-slate-300 hover:bg-white/5" />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {errorBanner}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 px-4 py-3">
        <p className="text-sm text-slate-400">
          <span className="font-semibold text-blue-50">{questions.length}</span> টি প্রশ্ন ·
          মোট <span className="font-semibold text-blue-50">{tally.total}</span> নম্বর
          {tally.isMixed ? (
            <span className="ml-1.5 text-slate-500">({tally.summary})</span>
          ) : null}
        </p>
        {tally.isMixed ? (
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">
            মিশ্র নম্বর — ভুল উত্তরে নেগেটিভ প্রশ্নের নিজের নম্বর অনুযায়ী কাটা হবে
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-6 lg:flex-row">
        <QuestionSidebar
          questions={questions}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onAdd={addQuestion}
          onImport={importQuestions}
          onImportErrors={setImportErrors}
          defaultMarks={defaultMarks}
          problemIds={problemIds}
        />
        {selected && (
          <QuestionEditor
            key={selected.id}
            question={selected}
            index={selectedIndex}
            defaultMarks={defaultMarks}
            onChange={updateQuestion}
            onDelete={() => deleteQuestion(selected.id)}
          />
        )}
      </div>
    </div>
  );
}
