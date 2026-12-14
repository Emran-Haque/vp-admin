import { COMMON } from "./sections";
import type { Question } from "./types";

const MAX_LISTED = 5;

function listed(names: string[]): string {
  const rest = names.length - MAX_LISTED;
  return names.slice(0, MAX_LISTED).join(", ") + (rest > 0 ? ` এবং আরও ${rest} টি` : "");
}

/** No option marked as right. The API needs one, so it must never be guessed. */
export const lacksAnswer = (correctIndex: number | null) =>
  correctIndex === null || correctIndex < 0;

/**
 * What still has to be filled in before these questions can be saved, naming
 * each question the way its list shows it. Null when there is nothing.
 *
 * `ignoreBlank` is for the pages that leave a question without text out of the
 * save instead of sending it.
 */
export function questionsToComplete(
  questions: Question[],
  { bySection, ignoreBlank = false }: { bySection: boolean; ignoreBlank?: boolean },
): string | null {
  const blank: string[] = [];
  const unanswered: string[] = [];
  const seen = new Map<string, number>();

  for (const question of questions) {
    const section = bySection ? question.optionalSubject ?? COMMON : COMMON;
    const number = (seen.get(section) ?? 0) + 1;
    seen.set(section, number);
    if (ignoreBlank && !question.text.trim()) continue;

    const name = `${bySection ? `${section || "Common"} · ` : ""}প্রশ্ন #${number}`;
    if (!question.text.trim() || question.options.some((option) => !option.trim())) blank.push(name);
    else if (lacksAnswer(question.correctIndex)) unanswered.push(name);
  }

  const messages: string[] = [];
  if (blank.length > 0) {
    messages.push(`লেখা বা অপশন ফাঁকা আছে: ${listed(blank)}। পূরণ করুন, অথবা মুছে দিন।`);
  }
  if (unanswered.length > 0) {
    messages.push(`সঠিক উত্তর বেছে দেওয়া হয়নি: ${listed(unanswered)}। সঠিক অপশনের বাম পাশের বাটনে চাপুন।`);
  }
  return messages.length > 0 ? messages.join(" ") : null;
}
