/**
 * Checks a negative-mark setting before it reaches the server.
 *
 * In "percentage" mode the server reads the number as a percent of each
 * question's own marks: 25 means 25%. Typing 0.25 there means 0.25%, which
 * rounds to nothing on a 1-mark question, so no wrong answer ever loses a mark.
 * That mistake is easy to make, so it is refused here with the fix spelled out.
 */
export type NegativeMode = "flat" | "percentage";

export function negativeMarkProblem(mode: NegativeMode, raw: string): string | null {
  const text = (raw || "").trim();
  if (!text) return null; // empty means 0: no negative marking
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) {
    return "নেগেটিভ মার্ক ০ বা তার বেশি একটি সংখ্যা হতে হবে।";
  }
  if (mode === "percentage") {
    if (value > 0 && value < 1) {
      return `শতাংশে ${text} মানে মাত্র ${text}% — এতে ১ নম্বরের প্রশ্নে ভুল হলে কিছুই কাটা যাবে না। ২৫% কাটতে চাইলে 25 লিখুন।`;
    }
    if (value > 100) {
      return "শতাংশ ১০০-এর বেশি হতে পারে না।";
    }
  }
  return null;
}

/** One line for summaries: "25% (প্রশ্নের নম্বরের)" or "0.5 (প্রতি ভুলে)". */
export function negativeMarkLabel(mode: NegativeMode, flat: string, percentage: string): string {
  return mode === "percentage"
    ? `${percentage || "0"}% (প্রশ্নের নম্বরের)`
    : `${flat || "0"} (প্রতি ভুলে)`;
}
