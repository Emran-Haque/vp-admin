"use client";

import { useState } from "react";
import ImageSizeHint from "@/components/image-size-hint";
import { AlertTriangle, ImagePlus, Save, X } from "lucide-react";
import {
  useCreateExamBatchMutation,
  useUpdateExamBatchMutation,
  type ExamBatch,
} from "@/redux/api/examsApi";
import { extractErrorMessage } from "@/lib/api-error";
import RichTextEditor from "@/components/rich-text-editor";
import Link from "next/link";
import { usePermissions } from "@/hooks/use-permissions";
import { useGetUnitsQuery } from "@/redux/api/unitsApi";
import IncludesEditor from "@/components/includes-editor";
import { draftsFromIncludes, serializeIncludes, type IncludeDraft } from "@/lib/rich-text";
import { discountAmountFromLegacy, formatBanglaMoney, offerPreview, originalPriceFromOffer } from "@/lib/offer-pricing";

/** Matches the public site's default heading when `includes_title` is blank. */
const DEFAULT_INCLUDES_TITLE = "এই ব্যাচে যা থাকছে";

const API_ORIGIN = "https://api.vaiyaderpathshala.com";

function resolveMediaUrl(value: string | null) {
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  try {
    return new URL(value.startsWith("/") ? value : `/${value}`, API_ORIGIN).toString();
  } catch {
    return value;
  }
}

type BatchForm = {
  unit_ids: number[];
  optional_enabled: boolean;
  optional_subjects: string[];
  optional_common_marks: string;
  optional_choice_marks: string;
  default_mcq_attempts: string;
  title: string;
  short_description: string;
  description: string;
  promo_video_url: string;
  /** Form-only switch: a free batch is saved as price 0 and needs no price. */
  is_free: boolean;
  price: string;
  discount_amount: string;
  start_date: string;
  end_date: string;
  is_published: boolean;
  includes_title: string;
};

const emptyForm: BatchForm = {
  unit_ids: [],
  optional_enabled: false,
  optional_subjects: [],
  optional_common_marks: "80",
  optional_choice_marks: "20",
  default_mcq_attempts: "1",
  title: "",
  short_description: "",
  description: "",
  promo_video_url: "",
  // A new batch starts paid with no price, so a batch only becomes free when
  // the admin ticks "ফ্রি ব্যাচ" — never by leaving the price at 0.
  is_free: false,
  price: "",
  discount_amount: "0.00",
  start_date: "",
  end_date: "",
  is_published: false,
  includes_title: "",
};

function formFromBatch(batch: ExamBatch): BatchForm {
  return {
    unit_ids: batch.units ?? [],
    optional_enabled: batch.optional_enabled ?? false,
    optional_subjects: batch.optional_subjects ?? [],
    optional_common_marks: batch.optional_common_marks ?? "80",
    optional_choice_marks: batch.optional_choice_marks ?? "20",
    default_mcq_attempts: String(batch.default_mcq_attempts ?? 1),
    title: batch.title,
    short_description: batch.short_description || "",
    description: batch.description || "",
    promo_video_url: batch.promo_video_url || "",
    // The API's only notion of "free" is price 0, so that is what ticks it.
    is_free: !(Number(batch.price) > 0),
    price: originalPriceFromOffer({
      price: batch.price,
      oldPrice: batch.old_price,
      discountAmount: batch.discount_amount,
    }) || "0.00",
    discount_amount: discountAmountFromLegacy({
      price: batch.price,
      oldPrice: batch.old_price,
      discountAmount: batch.discount_amount,
    }) || "0.00",
    start_date: batch.start_date || "",
    end_date: batch.end_date || "",
    is_published: batch.is_published,
    includes_title: batch.includes_title || "",
  };
}

const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/40";

/** Create / edit an exam batch in a popup. `batch` null → create mode.
 *  `startFree` pre-ticks "ফ্রি ব্যাচ" for a new batch (ফ্রি পরীক্ষা page). */
export default function BatchFormModal({
  batch,
  onClose,
  onSaved,
  startFree = false,
}: {
  batch: ExamBatch | null;
  onClose: () => void;
  onSaved: (saved: ExamBatch) => void;
  startFree?: boolean;
}) {
  const [form, setForm] = useState<BatchForm>(
    batch ? formFromBatch(batch) : { ...emptyForm, is_free: startFree },
  );
  const { isAdmin } = usePermissions();
  const { data: units = [] } = useGetUnitsQuery();
  const [newOptionalSubject, setNewOptionalSubject] = useState("");
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [videoThumbnail, setVideoThumbnail] = useState<File | null>(null);
  const [includes, setIncludes] = useState<IncludeDraft[]>(() => draftsFromIncludes(batch?.includes));
  const [error, setError] = useState<string | null>(null);
  const [createBatch, { isLoading: isCreating }] = useCreateExamBatchMutation();
  const [updateBatch, { isLoading: isUpdating }] = useUpdateExamBatchMutation();
  const isBusy = isCreating || isUpdating;

  const previewUrl = thumbnail
    ? URL.createObjectURL(thumbnail)
    : resolveMediaUrl(batch?.thumbnail ?? null);
  const videoPreviewUrl = videoThumbnail
    ? URL.createObjectURL(videoThumbnail)
    : resolveMediaUrl(batch?.promo_video_thumbnail ?? null);

  const set = <K extends keyof BatchForm>(key: K, value: BatchForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const pricingPreview = offerPreview(form.price, form.discount_amount);

  const save = async () => {
    if (!form.title.trim()) return;
    setError(null);
    const offer = form.is_free
      ? { salePrice: 0, discountAmount: 0 }
      : offerPreview(form.price, form.discount_amount);
    const attempts = Number(form.default_mcq_attempts);
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 20) {
      setError("প্রতিটি পরীক্ষা কতবার দেওয়া যাবে — ১ থেকে ২০ এর মধ্যে একটি সংখ্যা দিন।");
      return;
    }
    if (!form.is_free && !(offer.salePrice > 0)) {
      setError("ব্যাচের দাম দিন। ফ্রি ব্যাচ হলে \"ফ্রি ব্যাচ\" টিক দিন।");
      return;
    }
    try {
      let saved: ExamBatch;
      const includePayload = serializeIncludes(includes);
      if (thumbnail || videoThumbnail) {
        // Multipart when either image is picked — JSON cannot carry a file.
        const fd = new FormData();
        fd.append("title", form.title);
        fd.append("unit_ids", JSON.stringify(form.unit_ids));
        fd.append("optional_enabled", String(form.optional_enabled));
        fd.append("optional_subjects", JSON.stringify(form.optional_subjects));
        fd.append("optional_common_marks", form.optional_common_marks);
        fd.append("optional_choice_marks", form.optional_choice_marks);
        fd.append("default_mcq_attempts", String(attempts));
        fd.append("short_description", form.short_description);
        fd.append("description", form.description);
        fd.append("promo_video_url", form.promo_video_url);
        fd.append("price", String(offer.salePrice));
        fd.append("discount_amount", String(offer.discountAmount));
        fd.append("is_published", String(form.is_published));
        if (form.start_date) fd.append("start_date", form.start_date);
        if (form.end_date) fd.append("end_date", form.end_date);
        if (thumbnail) fd.append("thumbnail", thumbnail);
        if (videoThumbnail) fd.append("promo_video_thumbnail", videoThumbnail);
        fd.append("includes_title", form.includes_title);
        // Multipart cannot carry a nested list, so it goes as JSON text; the
        // API's IncludesField accepts either form.
        fd.append("includes", JSON.stringify(includePayload));
        saved = batch
          ? await updateBatch({ id: batch.id, data: fd }).unwrap()
          : await createBatch(fd).unwrap();
      } else {
        const payload = {
          ...form,
          default_mcq_attempts: attempts,
          // Form-only switch (undefined is dropped from the JSON body); the
          // API stores a free batch as price 0.
          is_free: undefined,
          price: String(offer.salePrice),
          discount_amount: String(offer.discountAmount),
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          includes: includePayload,
        };
        saved = batch
          ? await updateBatch({ id: batch.id, data: payload }).unwrap()
          : await createBatch(payload).unwrap();
      }
      onSaved(saved);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-[620px] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900 shadow-[0px_20px_60px_-15px_rgba(0,0,0,0.6)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h2 className="text-lg font-bold text-blue-50">
            {batch ? "ব্যাচ এডিট করুন" : "নতুন ব্যাচ তৈরি করুন"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-xl bg-white/5 text-slate-400 hover:bg-white/10"
          >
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

          <div className="rounded-xl border border-slate-800 p-4 text-blue-50">
            <div className="mb-2 flex items-center justify-between"><p className="text-sm font-bold">ভর্তি ইউনিট</p>{isAdmin && <Link href="/units" className="text-xs text-blue-300">ইউনিট যোগ বা এডিট করুন</Link>}</div>
            <div className="flex flex-wrap gap-2">
              {units.filter((unit) => unit.is_active || form.unit_ids.includes(unit.id)).map((unit) => (
                <label key={unit.id} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
                  <input type="checkbox" checked={form.unit_ids.includes(unit.id)} onChange={(event) => set("unit_ids", event.target.checked ? [...form.unit_ids, unit.id] : form.unit_ids.filter((id) => id !== unit.id))} />
                  {unit.name}
                </label>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 p-4 text-blue-50">
            <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.optional_enabled} onChange={(event) => set("optional_enabled", event.target.checked)} />এই ব্যাচে Optional বিষয় আছে</label>
            {form.optional_enabled && <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs">Common অংশের নম্বর<input className={fieldClass} type="number" min="0.01" step="0.01" value={form.optional_common_marks} onChange={(event) => set("optional_common_marks", event.target.value)} /></label>
                <label className="text-xs">প্রতিটি Optional বিষয়ের নম্বর<input className={fieldClass} type="number" min="0.01" step="0.01" value={form.optional_choice_marks} onChange={(event) => set("optional_choice_marks", event.target.value)} /></label>
              </div>
              <div className="flex gap-2"><input className={fieldClass} value={newOptionalSubject} onChange={(event) => setNewOptionalSubject(event.target.value)} placeholder="Optional বিষয়ের নাম" /><button type="button" className="rounded-lg bg-blue-600 px-3" onClick={() => { const name = newOptionalSubject.trim(); if (name && !form.optional_subjects.some((subject) => subject.toLowerCase() === name.toLowerCase())) set("optional_subjects", [...form.optional_subjects, name]); setNewOptionalSubject(""); }}>যোগ</button></div>
              <div className="flex flex-wrap gap-2">{form.optional_subjects.map((subject) => <button type="button" key={subject} className="rounded-full bg-slate-700 px-3 py-1 text-xs" onClick={() => set("optional_subjects", form.optional_subjects.filter((item) => item !== subject))}>{subject} ×</button>)}</div>
            </div>}
          </div>
          <div className="rounded-xl border border-slate-800 p-4 text-blue-50">
            <label className="block text-sm font-bold">
              প্রতিটি পরীক্ষা কতবার দেওয়া যাবে
              <input className={`${fieldClass} mt-2`} type="number" min="1" max="20" step="1" value={form.default_mcq_attempts} onChange={(event) => set("default_mcq_attempts", event.target.value)} />
            </label>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              সংখ্যা বদলালে এই ব্যাচের সব অনলাইন পরীক্ষায় একসাথে বসবে; রুটিনে নতুন পরীক্ষাও এটাই পাবে। প্রথমবারের ফলাফলই মেধাক্রমে যায়, পরেরগুলো শুধু অনুশীলন।
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">কভার ছবি</label>
            <label className="group relative flex h-36 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-700 bg-gray-800/50 hover:border-cyan-500/50">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="থাম্বনেইল" className="absolute inset-0 h-full w-full object-cover" />
              ) : null}
              <div className={`relative z-10 flex flex-col items-center gap-1.5 rounded-xl px-4 py-2 text-center ${previewUrl ? "bg-black/50 text-white" : "text-slate-400"}`}>
                <ImagePlus size={22} />
                <span className="text-xs font-bold">{previewUrl ? "ছবি পরিবর্তন করুন" : "কভার ছবি আপলোড করুন"}</span>
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)} />
            </label>
            <ImageSizeHint kind="examBatchThumbnail" />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">ব্যাচের নাম *</label>
            <input className={fieldClass} placeholder="যেমন: ভর্তি ফাইনাল মডেল টেস্ট ব্যাচ" value={form.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">সংক্ষিপ্ত বিবরণ</label>
            <input className={fieldClass} placeholder="এক লাইনের বিবরণ" value={form.short_description} onChange={(e) => set("short_description", e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">বিস্তারিত বিবরণ</label>
            <RichTextEditor
              minHeight={200}
              placeholder="ব্যাচ সম্পর্কে বিস্তারিত"
              onChange={(next) => set("description", next)}
              value={form.description}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">প্রমো ভিডিও URL</label>
            <input className={fieldClass} placeholder="YouTube / Facebook / Drive / Vimeo link" value={form.promo_video_url} onChange={(e) => set("promo_video_url", e.target.value)} />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-400">প্রমো ভিডিও থাম্বনেইল</label>
            <label className="group relative flex h-32 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-700 bg-gray-800/50 hover:border-cyan-500/50">
              {videoPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={videoPreviewUrl} alt="ভিডিও থাম্বনেইল" className="absolute inset-0 h-full w-full object-cover" />
              ) : null}
              <div className={`relative z-10 flex flex-col items-center gap-1.5 rounded-xl px-4 py-2 text-center ${videoPreviewUrl ? "bg-black/50 text-white" : "text-slate-400"}`}>
                <ImagePlus size={20} />
                <span className="text-xs font-bold">{videoPreviewUrl ? "ছবি পরিবর্তন করুন" : "ভিডিও থাম্বনেইল আপলোড করুন"}</span>
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => setVideoThumbnail(e.target.files?.[0] ?? null)} />
            </label>
            <ImageSizeHint kind="promoVideoThumbnail" />
            <p className="mt-1 text-[11px] leading-5 text-slate-500">
              প্লে বাটনের পেছনে এই ছবিটি দেখা যাবে। না দিলে কভার ছবিটিই ব্যবহার হবে।
            </p>
          </div>
          <label className="flex items-start gap-2 rounded-xl border border-slate-800 bg-gray-800/50 px-4 py-3 text-sm font-semibold text-slate-200">
            <input
              type="checkbox"
              className="mt-1"
              checked={form.is_free}
              onChange={(e) => set("is_free", e.target.checked)}
            />
            <span>
              ফ্রি ব্যাচ
              <span className="mt-0.5 block text-[11px] font-normal leading-5 text-slate-500">
                টিক দিলে দাম লাগবে না। লগইন করা শিক্ষার্থী ব্যাচ খুললেই যুক্ত হয়ে পরীক্ষা দিতে পারবে।
              </span>
            </span>
          </label>
          {form.is_free ? null : (
            <>
              <div className="grid grid-cols-2 gap-2 max-[520px]:grid-cols-1">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">মূল দাম (৳)</label>
                  <input className={fieldClass} placeholder="যেমন: 500" value={form.price} onChange={(e) => set("price", e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-400">ডিসকাউন্ট এমাউন্ট (৳)</label>
                  <input className={fieldClass} placeholder="0" value={form.discount_amount} onChange={(e) => set("discount_amount", e.target.value)} />
                </div>
              </div>
              <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 p-3 text-xs leading-6 text-slate-300">
                <span className="font-semibold text-cyan-200">অটো হিসাব:</span>{" "}
                ছাড়ের পর দাম {formatBanglaMoney(pricingPreview.salePrice)} · ছাড়{" "}
                {formatBanglaMoney(pricingPreview.discountAmount)} (
                {pricingPreview.percent.toLocaleString("bn-BD", { maximumFractionDigits: 2 })}%)
                {pricingPreview.hasOffer ? ` · আগের দাম ${formatBanglaMoney(pricingPreview.oldPrice)}` : ""}
              </div>
            </>
          )}
          <div className="grid grid-cols-2 gap-2 max-[520px]:grid-cols-1">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">শুরুর তারিখ</label>
              <input className={fieldClass} type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-400">শেষ তারিখ</label>
              <input className={fieldClass} type="date" value={form.end_date} onChange={(e) => set("end_date", e.target.value)} />
            </div>
          </div>
          <IncludesEditor
            items={includes}
            label="এই ব্যাচে যা থাকছে"
            onItemsChange={setIncludes}
            onTitleChange={(value) => set("includes_title", value)}
            title={form.includes_title}
            titlePlaceholder={DEFAULT_INCLUDES_TITLE}
          />

          <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-gray-800/50 px-4 py-3 text-sm font-semibold text-slate-200">
            <input type="checkbox" checked={form.is_published} onChange={(e) => set("is_published", e.target.checked)} />
            শিক্ষার্থীদের জন্য প্রকাশ করুন (তালিকা ও ক্রয় অপশনে দেখাবে)
          </label>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/5"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={save}
            disabled={isBusy || !form.title.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Save size={16} />
            {isBusy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
          </button>
        </div>
      </div>
    </div>
  );
}
