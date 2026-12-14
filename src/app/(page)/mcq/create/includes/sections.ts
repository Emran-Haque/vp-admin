import { formatMarks } from "@/lib/marks";
import type { ExamBasicInfo, Question } from "./types";

/** How an Optional paper is divided: one Common part, then each subject. */
export type OptionalPaper = {
  subjects: string[];
  commonMarks: string;
  choiceMarks: string;
};

/** Same value the API stores on a question everyone gets. */
export const COMMON = "";

export type PaperSection = {
  /** COMMON, or the Optional subject's name. */
  key: string;
  label: string;
  /** False when questions still point at a subject this exam no longer has. */
  isKnown: boolean;
  questions: Question[];
  /** Questions with text. A blank one the admin just opened is not counted. */
  readyCount: number;
  marks: number;
  target: number;
  /** target − marks: positive is still needed, negative is too many. */
  remaining: number;
};

const sectionOf = (question: Question) => question.optionalSubject ?? COMMON;
const round = (value: number) => Math.round(value * 100) / 100;

export function optionalPaperOf(info: ExamBasicInfo): OptionalPaper | undefined {
  if (!info.optionalEnabled) return undefined;
  return {
    subjects: info.optionalSubjects,
    commonMarks: info.optionalCommonMarks,
    choiceMarks: info.optionalChoiceMarks,
  };
}

export function buildSections(
  questions: Question[],
  paper: OptionalPaper,
  defaultMarks: string,
): PaperSection[] {
  const known = [COMMON, ...paper.subjects];
  const unknown = [...new Set(questions.map(sectionOf))].filter((key) => !known.includes(key));

  return [...known, ...unknown].map((key) => {
    const own = questions.filter((question) => sectionOf(question) === key);
    const ready = own.filter((question) => question.text.trim());
    const isKnown = known.includes(key);
    const target = !isKnown ? 0 : Number(key === COMMON ? paper.commonMarks : paper.choiceMarks) || 0;
    const marks = round(
      ready.reduce((sum, question) => sum + (Number(question.marks.trim() || defaultMarks) || 0), 0),
    );
    return {
      key,
      label: key === COMMON ? "Common" : key,
      isKnown,
      questions: own,
      readyCount: ready.length,
      marks,
      target,
      remaining: round(target - marks),
    };
  });
}

/**
 * Put questions at the end of a section without moving any other question.
 *
 * Students see questions in array order, so a section uploaded late still has
 * to land in its own place: GK uploaded first must not end up before Common.
 */
export function addToSection(
  questions: Question[],
  added: Question[],
  section: string,
  paper: OptionalPaper,
): Question[] {
  const order = [COMMON, ...paper.subjects];
  const rank = order.indexOf(section);
  let at = questions.findLastIndex((question) => sectionOf(question) === section);
  if (at === -1) {
    at = questions.findLastIndex((question) => {
      const own = order.indexOf(sectionOf(question));
      return own !== -1 && own < rank;
    });
  }
  const tagged = added.map((question) => ({ ...question, optionalSubject: section }));
  return [...questions.slice(0, at + 1), ...tagged, ...questions.slice(at + 1)];
}

/** "20 × 1" or "10 × 1 + 5 × 2": how a section's marks are spread. */
function markPattern(section: PaperSection, defaultMarks: string): string {
  const counts = new Map<number, number>();
  for (const question of section.questions) {
    if (!question.text.trim()) continue;
    const mark = Number(question.marks.trim() || defaultMarks) || 0;
    counts.set(mark, (counts.get(mark) ?? 0) + 1);
  }
  return [...counts]
    .sort(([a], [b]) => a - b)
    .map(([mark, count]) => `${count} টি × ${formatMarks(mark)} নম্বর`)
    .join(" + ");
}

/**
 * Why the server would refuse to publish this paper, in the admin's words.
 * Mirrors `validate_optional_paper` in the API, which stays the final check.
 */
export function optionalPaperProblems(
  questions: Question[],
  paper: OptionalPaper,
  defaultMarks: string,
): string[] {
  const sections = buildSections(questions, paper, defaultMarks);
  const problems: string[] = [];

  for (const section of sections) {
    if (!section.isKnown) {
      problems.push(`${section.label}: এই বিষয়টি এই পরীক্ষায় নেই। এর প্রশ্নগুলো অন্য অংশে সরান বা মুছে দিন।`);
    } else if (section.remaining > 0) {
      problems.push(`${section.label}: আরও ${formatMarks(section.remaining)} নম্বরের প্রশ্ন লাগবে।`);
    } else if (section.remaining < 0) {
      problems.push(`${section.label}: ${formatMarks(-section.remaining)} নম্বরের প্রশ্ন বেশি আছে।`);
    }
  }
  if (problems.length > 0) return problems;

  const subjects = sections.filter((section) => section.key !== COMMON);
  const patterns = subjects.map((section) => markPattern(section, defaultMarks));
  if (new Set(patterns).size > 1) {
    problems.push(
      `সব Optional বিষয়ে প্রশ্নের সংখ্যা ও নম্বর একই রকম হতে হবে। এখন আছে: ${subjects
        .map((section, index) => `${section.label}: ${patterns[index]}`)
        .join(", ")}।`,
    );
  }
  return problems;
}
