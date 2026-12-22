"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ChevronDown, FileDown, Loader2, MessageSquare, Trophy, X } from "lucide-react";
import {
  useLazyGetExamAttemptsQuery,
  usePublishExamResultMutation,
  type ExamAttempt,
} from "@/redux/api/examsApi";
import { usePermissions } from "@/hooks/use-permissions";
import type { PermissionKey } from "@/components/nav-items";
import { extractErrorMessage } from "@/lib/api-error";
import { TopThreeModal } from "@/app/(page)/mcq/includes/leaderboard-buttons";
import {
  downloadLeaderboardPdf,
  loadLeaderboardFont,
  rankedOnly,
  type LeaderboardExam,
} from "@/app/(page)/mcq/includes/leaderboard";

/** What an exam card has to know for its result actions. */
export type ResultMenuExam = LeaderboardExam & {
  id: number;
  /** The course whose students the backend notifies; null (exam batch) notifies nobody. */
  course?: number | null;
  result_status: string;
  is_result_published?: boolean;
  result_publish_at?: string | null;
  end_time?: string | null;
  /** Linked copies elsewhere; publishing reaches them too. */
  linked_courses?: { course_title: string }[];
};

export function isResultPublished(exam: Pick<ResultMenuExam, "result_status" | "is_result_published">) {
  return Boolean(exam.is_result_published) || exam.result_status === "published";
}

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function isFuture(value: string | null | undefined) {
  return Boolean(value) && new Date(value as string).getTime() > Date.now();
}

/** ফলাফল প্রকাশিত / নির্ধারিত / বাকি, for cards that did not show it before. */
export function ResultStatusBadge({ exam, className = "" }: { exam: ResultMenuExam; className?: string }) {
  let label = "ফলাফল বাকি";
  let tone = "border-slate-600/50 bg-white/5 text-slate-300";
  if (isResultPublished(exam)) {
    label = "ফলাফল প্রকাশিত";
    tone = "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  } else if (exam.result_status === "pending" && exam.result_publish_at) {
    label = `ফলাফল ${formatWhen(exam.result_publish_at)}`;
    tone = "border-amber-500/30 bg-amber-500/10 text-amber-200";
  }
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${tone} ${className}`}>
      {label}
    </span>
  );
}

type MenuItem = { key: string; label: string; icon: typeof Trophy; onSelect?: () => void; href?: string };
/** Where the menu opens: under the button, or a bottom sheet on a phone. */
type Place = { top: number; right: number } | "sheet";

function placeMenu(button: HTMLElement, itemCount: number): Place {
  if (window.matchMedia("(max-width: 639px)").matches) return "sheet";
  const rect = button.getBoundingClientRect();
  const height = itemCount * 44 + 16;
  const below = rect.bottom + 6;
  const top = below + height > window.innerHeight ? Math.max(8, rect.top - 6 - height) : below;
  return { top, right: Math.max(8, window.innerWidth - rect.right) };
}

/**
 * One "ফলাফল" button per exam card: publish the result (after a confirm
 * dialog), the top-three image, the leaderboard PDF and the guardian SMS.
 *
 * `publishPermission` is the flag the backend wants for this exam (course,
 * exam batch …); null hides publishing (offline exams publish from marks).
 * Items the user may not use are not shown; with none, nothing renders.
 */
export default function ExamResultMenu({
  exam,
  publishPermission,
  onPublished,
}: {
  exam: ResultMenuExam;
  publishPermission: PermissionKey | null;
  onPublished?: () => void;
}) {
  const { hasPermission } = usePermissions();
  const [place, setPlace] = useState<Place | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"pdf" | "top" | null>(null);
  const [topAttempts, setTopAttempts] = useState<ExamAttempt[] | null>(null);
  const [fetchAttempts] = useLazyGetExamAttemptsQuery();
  const trigger = useRef<HTMLButtonElement>(null);
  // Stable, so the open menu is not re-focused each time the list re-renders.
  const closeMenu = useCallback(() => {
    setPlace(null);
    trigger.current?.focus({ preventScroll: true });
  }, []);
  const closeTopThree = useCallback(() => setTopAttempts(null), []);

  const published = isResultPublished(exam);
  const canPublish = !published && publishPermission !== null && hasPermission(publishPermission);
  const canLeaderboard = hasPermission("can_view_results");
  const canSms = published && hasPermission("can_send_guardian_sms");

  // Every finished attempt, all pages (the API caps a page at 100).
  async function loadAll() {
    const all: ExamAttempt[] = [];
    for (let page = 1; ; page++) {
      const res = await fetchAttempts({ exam: exam.id, completed: true, ordering: "-final_marks", page, page_size: 100 }).unwrap();
      all.push(...res.results);
      if (!res.next) break;
    }
    return all;
  }

  async function leaderboard(kind: "pdf" | "top") {
    setBusy(kind);
    try {
      const all = await loadAll();
      if (rankedOnly(all).length === 0) {
        window.alert("এই পরীক্ষায় এখনো কোনো র‍্যাঙ্ক করা ফলাফল নেই।");
        return;
      }
      if (kind === "pdf") {
        await downloadLeaderboardPdf(exam, all);
      } else {
        await loadLeaderboardFont().catch(() => undefined);
        setTopAttempts(all);
      }
    } catch {
      window.alert(kind === "pdf" ? "লিডারবোর্ড PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।" : "ফলাফল আনা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setBusy(null);
    }
  }

  const items: MenuItem[] = [];
  if (canPublish) items.push({ key: "publish", label: "ফলাফল প্রকাশ করুন…", icon: CheckCircle2, onSelect: () => setConfirming(true) });
  if (canLeaderboard) {
    items.push({ key: "top", label: "সেরা ৩ (ছবি)", icon: Trophy, onSelect: () => leaderboard("top") });
    items.push({ key: "pdf", label: "লিডারবোর্ড PDF", icon: FileDown, onSelect: () => leaderboard("pdf") });
  }
  if (canSms) items.push({ key: "sms", label: "অভিভাবক SMS", icon: MessageSquare, href: "/guardian-sms" });
  if (items.length === 0) return null;

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={(event) => setPlace(place ? null : placeMenu(event.currentTarget, items.length))}
        disabled={busy !== null}
        aria-haspopup="menu"
        aria-expanded={place !== null}
        className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 text-xs font-black text-amber-100 hover:bg-amber-500/20 disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Trophy size={14} />}
        {busy === "pdf" ? "PDF তৈরি হচ্ছে…" : busy === "top" ? "লোড হচ্ছে…" : "ফলাফল"}
        <ChevronDown size={13} />
      </button>
      {place ? <Menu place={place} items={items} onClose={closeMenu} /> : null}
      {confirming ? (
        <PublishResultDialog
          exam={exam}
          onClose={() => setConfirming(false)}
          onPublished={() => {
            setConfirming(false);
            onPublished?.();
          }}
        />
      ) : null}
      {/* Above any modal the card itself sits in (course lecture modals are z-[120]). */}
      {topAttempts ? (
        <TopLayer onClose={closeTopThree}>
          <TopThreeModal exam={exam} attempts={topAttempts} onClose={closeTopThree} />
        </TopLayer>
      ) : null}
    </>
  );
}

/**
 * Puts the top-three card above any modal the exam row sits in and keeps
 * Escape to itself, so it closes only the card and not that modal too.
 */
function TopLayer({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = layer.current;
    if (!element) return;
    element.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    element.addEventListener("keydown", onKey);
    return () => element.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div ref={layer} tabIndex={-1} className="relative z-[150] outline-none">{children}</div>,
    document.body,
  );
}

/**
 * The menu lives in a portal: exam rows sit in scrolling tables and cards
 * that would clip it. Desktop: under the button. Phone: a bottom sheet.
 */
function Menu({ place, items, onClose }: { place: Place; items: MenuItem[]; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    element.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    // Keys are handled on the menu itself and stopped there, so Escape closes
    // only the menu and not a modal the card sits in (they listen on document).
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const entries = [...element.querySelectorAll<HTMLElement>("[role=menuitem]")];
      const index = entries.indexOf(document.activeElement as HTMLElement);
      const next = event.key === "ArrowDown" ? (index + 1) % entries.length : (index - 1 + entries.length) % entries.length;
      entries[next]?.focus();
      event.preventDefault();
    };
    // The menu is placed once; moving the page would leave it behind.
    const close = () => onClose();
    element.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      element.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [onClose]);

  const itemClass = "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold text-slate-100 hover:bg-white/5 focus:bg-white/10 focus:outline-none";
  return createPortal(
    <div className={`fixed inset-0 z-[140] ${place === "sheet" ? "bg-slate-950/70" : ""}`} onClick={onClose}>
      <div
        ref={panel}
        role="menu"
        onClick={(event) => event.stopPropagation()}
        style={place === "sheet" ? undefined : { top: place.top, right: place.right }}
        className={`fixed border border-slate-700 bg-slate-900 p-2 shadow-[0_18px_50px_rgba(0,0,0,0.5)] ${
          place === "sheet" ? "inset-x-0 bottom-0 rounded-t-2xl pb-6" : "w-60 rounded-2xl"
        }`}
      >
        {items.map(({ key, label, icon: Icon, onSelect, href }) =>
          href ? (
            <Link key={key} href={href} role="menuitem" onClick={onClose} className={itemClass}>
              <Icon size={16} className="text-amber-300" /> {label}
            </Link>
          ) : (
            <button key={key} type="button" role="menuitem" onClick={() => { onClose(); onSelect?.(); }} className={itemClass}>
              <Icon size={16} className="text-amber-300" /> {label}
            </button>
          ),
        )}
      </div>
    </div>,
    document.body,
  );
}

function PublishResultDialog({ exam, onClose, onPublished }: {
  exam: ResultMenuExam; onClose: () => void; onPublished: () => void;
}) {
  const [publish, { isLoading }] = usePublishExamResultMutation();
  const [error, setError] = useState<string | null>(null);
  const running = isFuture(exam.end_time);
  const scheduled = exam.result_status === "pending" && isFuture(exam.result_publish_at);
  const linked = exam.linked_courses?.length ?? 0;
  const box = useRef<HTMLDivElement>(null);

  // Escape is caught on the dialog and stopped, like the menu's.
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      if (!isLoading) onClose();
    };
    element.addEventListener("keydown", onKey);
    return () => element.removeEventListener("keydown", onKey);
  }, [isLoading, onClose]);

  async function confirm() {
    if (isLoading) return;
    setError(null);
    try {
      await publish({ id: exam.id }).unwrap();
      onPublished();
    } catch (cause) {
      setError(extractErrorMessage(cause));
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby="publish-result-title"
        className="max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-2xl border border-amber-500/25 bg-slate-950 shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 p-5">
          <div>
            <h2 id="publish-result-title" className="text-base font-black text-slate-50">ফলাফল প্রকাশ করবেন?</h2>
            <p className="mt-1 text-sm text-slate-400">{exam.title}</p>
          </div>
          <button type="button" onClick={onClose} disabled={isLoading} aria-label="বন্ধ করুন"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-white/10 text-slate-400 hover:bg-white/5 disabled:opacity-60">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 p-5 text-sm leading-6 text-slate-300">
          {running ? (
            <p className="flex gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 font-semibold text-red-200">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" />
              <span>
                পরীক্ষা এখনো শেষ হয়নি (শেষ হবে {formatWhen(exam.end_time as string)})। এখন প্রকাশ করলে যারা জমা দিয়েছে
                তারা সঠিক উত্তর দেখে ফেলবে, আর যারা এখনো পরীক্ষা দিচ্ছে তাদের কাছে ছড়িয়ে যেতে পারে।
              </span>
            </p>
          ) : null}
          {scheduled ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-amber-100">
              ফলাফল {formatWhen(exam.result_publish_at as string)}-এ নিজে থেকে প্রকাশ হওয়ার কথা। এখন প্রকাশ করলে সেই সময়ের অপেক্ষা করবে না।
            </p>
          ) : null}
          <ul className="list-disc space-y-1 pl-5">
            {exam.course ? (
              <li>কোর্সের সব শিক্ষার্থী নোটিফিকেশন পাবে।</li>
            ) : (
              <li>শিক্ষার্থীদের কাছে কোনো নোটিফিকেশন যাবে না — ফলাফল তাদের পরীক্ষার পাতায় দেখা যাবে।</li>
            )}
            <li>অভিভাবক SMS-এর ড্রাফট তৈরি হবে — নিজে থেকে পাঠানো হবে না।</li>
            {linked > 0 ? <li>লিংক করা আরও {linked.toLocaleString("bn-BD")}টি কোর্সেও প্রকাশ হবে।</li> : null}
          </ul>
          <p className="font-semibold text-slate-100">প্রকাশের পরে আর ফেরানো যাবে না।</p>
          {error ? <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-red-200">{error}</p> : null}
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-white/10 p-5 max-[420px]:grid-cols-1">
          {/* Focus starts on the safe choice. */}
          <button type="button" onClick={onClose} disabled={isLoading} autoFocus
            className="h-11 rounded-xl border border-white/10 px-4 text-sm font-bold text-slate-200 hover:bg-white/5 disabled:opacity-60">
            বাতিল
          </button>
          <button type="button" onClick={confirm} disabled={isLoading}
            className={`h-11 rounded-xl px-4 text-sm font-bold disabled:cursor-wait disabled:opacity-60 ${running ? "bg-red-500 text-white hover:bg-red-400" : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"}`}>
            {isLoading ? "প্রকাশ হচ্ছে…" : running ? "তবুও প্রকাশ করুন" : "প্রকাশ করুন"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
