import type { ExamQuestion, SaveExamQuestionInput, SaveExamQuestionsError } from "@/redux/api/examsApi";
import { extractErrorMessage, getApiErrorStatus } from "@/lib/api-error";
import { COMMON } from "./sections";
import type { Question } from "./types";

const optionLetters = ["A", "B", "C", "D"] as const;
export const isPersisted = (id: string) => /^\d+$/.test(id);

/** What the server stores for a question, without its position. */
export function questionFields(q: Question, optionalEnabled: boolean): SaveExamQuestionInput {
  return {
    question_text: q.text,
    image_alt_text: q.imageAltText,
    option_a: q.options[0] ?? "",
    option_b: q.options[1] ?? "",
    option_c: q.options[2] ?? "",
    option_d: q.options[3] ?? "",
    correct_option: optionLetters[q.correctIndex ?? 0],
    explanation: q.explanation,
    optional_subject: optionalEnabled ? (q.optionalSubject ?? "") : "",
    // Blank means "use this exam's default", resolved by the server.
    ...(q.marks.trim() ? { marks: q.marks.trim() } : {}),
  };
}

/** A fingerprint of a saved question, to tell an edited one from an untouched one. */
export function fingerprint(q: Question, optionalEnabled: boolean, order: number): string {
  return JSON.stringify({ ...questionFields(q, optionalEnabled), order });
}

/** Each saved question's fingerprint, as the server now has the paper. */
export function snapshot(questions: Question[], optionalEnabled: boolean): Map<string, string> {
  return new Map(
    questions
      .filter((q) => q.text.trim())
      .map((q, i) => [q.id, fingerprint(q, optionalEnabled, i + 1)] as const)
      .filter(([id]) => isPersisted(id)),
  );
}

export type SavePlan = {
  /** Sent items, and the local question each one is. */
  items: SaveExamQuestionInput[];
  localIds: string[];
  /** Saved questions that are gone, or were emptied, from the paper. */
  remove: number[];
};

/**
 * Only what changed since the last save: new questions, edited ones (any
 * field, its place in the paper, or its picture) and removed ones. A saved
 * question whose text was cleared counts as removed.
 */
export function planSave(
  questions: Question[],
  saved: ReadonlyMap<string, string>,
  optionalEnabled: boolean,
): SavePlan {
  const items: SaveExamQuestionInput[] = [];
  const localIds: string[] = [];
  const kept = new Set<string>();
  questions
    .filter((q) => q.text.trim())
    .forEach((q, index) => {
      const order = index + 1;
      const persisted = isPersisted(q.id);
      if (persisted) kept.add(q.id);
      const changed =
        !persisted ||
        saved.get(q.id) !== fingerprint(q, optionalEnabled, order) ||
        q.removeImage ||
        Boolean(q.imageFile);
      if (!changed) return;
      items.push({
        ...(persisted ? { id: Number(q.id) } : {}),
        ...questionFields(q, optionalEnabled),
        ...(q.removeImage && !q.imageFile ? { image: null } : {}),
        order,
      });
      localIds.push(q.id);
    });
  const remove = [...saved.keys()].filter((id) => !kept.has(id)).map(Number);
  return { items, localIds, remove };
}

/** "প্রশ্ন #12", or "Biology · প্রশ্ন #3" on an Optional paper: the sidebar's numbering. */
export function questionLabel(questions: Question[], id: string, bySection: boolean): string {
  const target = questions.find((q) => q.id === id);
  if (!target) return "একটি প্রশ্ন";
  const section = bySection ? target.optionalSubject ?? COMMON : COMMON;
  const number = questions.filter((q) => (bySection ? q.optionalSubject ?? COMMON : COMMON) === section)
    .findIndex((q) => q.id === id) + 1;
  return `${bySection ? `${section || "Common"} · ` : ""}প্রশ্ন #${number}`;
}

const FIELD_LABEL: Record<string, string> = {
  question_text: "প্রশ্নের লেখা",
  option_a: "অপশন ক",
  option_b: "অপশন খ",
  option_c: "অপশন গ",
  option_d: "অপশন ঘ",
  correct_option: "সঠিক উত্তর",
  explanation: "ব্যাখ্যা",
  marks: "নম্বর",
  optional_subject: "Optional বিষয়",
  image: "ছবি",
  image_alt_text: "ছবির বিবরণ",
};

const COMMON_MESSAGES: [RegExp, string][] = [
  [/may not be blank|required/i, "ফাঁকা রাখা যাবে না।"],
  [/not a valid choice/i, "ঠিক মান নয়।"],
  [/valid number/i, "সংখ্যা দিন।"],
  [/greater than or equal/i, "০-এর বেশি হতে হবে।"],
  [/no more than \d+ digits|decimal places/i, "নম্বরটি খুব বড় বা দশমিকের পরে বেশি ঘর।"],
  [/no more than \d+ characters/i, "লেখাটি খুব লম্বা।"],
];

function inBangla(message: string): string {
  for (const [pattern, text] of COMMON_MESSAGES) if (pattern.test(message)) return text;
  return message;
}

/**
 * Turn a refused save into one message naming each question and what is wrong
 * with it, plus the ids to mark. `localIds` are the sent items' questions.
 */
export function describeRefusal(
  body: SaveExamQuestionsError | undefined,
  localIds: string[],
  questions: Question[],
  bySection: boolean,
): { message: string; problemIds: string[] } {
  const perQuestion = body && typeof body.questions === "object" ? body.questions : null;
  if (!perQuestion) {
    const reason = (typeof body?.questions === "string" && body.questions) || body?.delete || body?.detail;
    return { message: `${reason || "সংরক্ষণ করা যায়নি।"} কিছুই সংরক্ষণ হয়নি।`, problemIds: [] };
  }
  const lines: string[] = [];
  const problemIds: string[] = [];
  Object.entries(perQuestion)
    .sort(([a], [b]) => Number(a) - Number(b))
    .forEach(([index, fields]) => {
      const id = localIds[Number(index)];
      if (!id) return;
      problemIds.push(id);
      const parts = Object.entries(fields).map(([field, messages]) => {
        const text = inBangla(Array.isArray(messages) ? String(messages[0]) : String(messages));
        return FIELD_LABEL[field] ? `${FIELD_LABEL[field]}: ${text}` : text;
      });
      lines.push(`${questionLabel(questions, id, bySection)} — ${parts.join(" ")}`);
    });
  return {
    message: `কিছু প্রশ্নে সমস্যা আছে, তাই কিছুই সংরক্ষণ হয়নি। ঠিক করে আবার সংরক্ষণ করুন। ${lines.join(" · ")}`,
    problemIds,
  };
}

export type PaperSaveOutcome = {
  /** The paper as it now stands: blank questions dropped, new ones carrying their server id. */
  questions: Question[];
  /** Pass back as `saved` next time. */
  saved: Map<string, string>;
  /** Something to show in red; null when everything went through. */
  error: string | null;
  /** Questions to mark, the first one to open. */
  problemIds: string[];
  /** False only when the server refused the text: then nothing was written. */
  textSaved: boolean;
  /** How many questions were sent, removed or given a picture. */
  changes: number;
};

/**
 * Save a question paper: one request with every changed question (all of it
 * written, or none), then one request per new picture. A picture that fails
 * does not undo the text; saving again sends only the pictures.
 */
export async function saveQuestionPaper({
  questions,
  saved,
  optionalEnabled,
  bySection,
  send,
  uploadImage,
  onProgress,
}: {
  questions: Question[];
  saved: ReadonlyMap<string, string>;
  optionalEnabled: boolean;
  /** Number questions by Optional section in messages, as the sidebar does. */
  bySection: boolean;
  send: (plan: { questions: SaveExamQuestionInput[]; delete: number[] }) => Promise<{ questions: ExamQuestion[] }>;
  uploadImage: (q: Question) => Promise<ExamQuestion>;
  onProgress?: (text: string) => void;
}): Promise<PaperSaveOutcome> {
  const plan = planSave(questions, saved, optionalEnabled);
  let current = questions.filter((q) => q.text.trim());
  if (plan.items.length > 0 || plan.remove.length > 0) {
    onProgress?.(`${plan.items.length + plan.remove.length}টি পরিবর্তন সংরক্ষণ হচ্ছে…`);
    let result;
    try {
      result = await send({ questions: plan.items, delete: plan.remove });
    } catch (err) {
      const base = { questions, saved: new Map(saved), textSaved: false, changes: 0 };
      if (getApiErrorStatus(err) !== 400) {
        return { ...base, error: `${extractErrorMessage(err)} কিছুই সংরক্ষণ হয়নি — আবার চেষ্টা করুন।`, problemIds: [] };
      }
      const refusal = describeRefusal(
        (err as { data?: SaveExamQuestionsError }).data,
        plan.localIds,
        questions,
        bySection,
      );
      return { ...base, error: refusal.message, problemIds: refusal.problemIds };
    }
    // New questions get their server id; everything else stays as typed.
    const newIds = new Map(plan.localIds.map((localId, i) => [localId, String(result.questions[i].id)]));
    const byId = new Map(result.questions.map((q) => [String(q.id), q]));
    current = current.map((q) => {
      const id = newIds.get(q.id) ?? q.id;
      const fresh = byId.get(id);
      return fresh
        ? { ...q, id, imageUrl: fresh.image, imageAltText: fresh.image_alt_text, removeImage: false }
        : { ...q, id };
    });
  }
  const nextSaved = snapshot(current, optionalEnabled);

  const withImage = current.filter((q) => q.imageFile);
  const failed: string[] = [];
  for (let i = 0; i < withImage.length; i++) {
    const q = withImage[i];
    onProgress?.(`ছবি আপলোড হচ্ছে… (${i + 1}/${withImage.length})`);
    try {
      const uploaded = await uploadImage(q);
      current = current.map((item) =>
        item.id === q.id ? { ...item, imageUrl: uploaded.image, imageFile: null, imageAltText: uploaded.image_alt_text } : item,
      );
    } catch {
      failed.push(q.id);
    }
  }
  const changes = plan.items.length + plan.remove.length + withImage.length - failed.length;
  if (failed.length > 0) {
    const names = failed.map((id) => questionLabel(current, id, bySection)).join(", ");
    return {
      questions: current,
      saved: nextSaved,
      error: `প্রশ্নের লেখা সংরক্ষণ হয়েছে, কিন্তু ${names}-এর ছবি আপলোড হয়নি। আবার সংরক্ষণ করলে শুধু ছবিগুলো আবার যাবে।`,
      problemIds: failed,
      textSaved: true,
      changes,
    };
  }
  return { questions: current, saved: nextSaved, error: null, problemIds: [], textSaved: true, changes };
}
