"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ImageSizeHint, { type ImageKind } from "@/components/image-size-hint";
import { Upload, X, FileText, Image as ImageIcon, FolderCog } from "lucide-react";
import { useGetCourseCategoriesQuery } from "@/redux/api/coursesApi";
import { usePermissions } from "@/hooks/use-permissions";
import IncludedAccessField from "./included-access-field";
import UnitOptionalField from "./unit-optional-field";
import type { BasicInfo, CourseFiles } from "./types";
import ManageCourseCategoriesModal from "./manage-categories-modal";
import AutoTextarea from "@/components/auto-textarea";
import RichTextEditor from "@/components/rich-text-editor";
import { formatBanglaMoney, offerPreview } from "@/lib/offer-pricing";

type ExistingCourseFiles = {
  thumbnail: string | null;
  coverImage: string | null;
  promoVideoThumbnail: string | null;
  syllabusPdf: string | null;
};

type Props = {
  value: BasicInfo;
  onChange: (value: BasicInfo) => void;
  files: CourseFiles;
  onFilesChange: (files: CourseFiles) => void;
  existingFiles?: ExistingCourseFiles;
  lockDeliveryMode?: boolean;
  courseId?: number;
};

const levels = [
  { value: "beginner", label: "শুরুর স্তর" },
  { value: "intermediate", label: "মধ্যম স্তর" },
  { value: "advanced", label: "উচ্চ স্তর" },
];

const offlineClassDays = [
  { value: "sat", label: "শনি" },
  { value: "sun", label: "রবি" },
  { value: "mon", label: "সোম" },
  { value: "tue", label: "মঙ্গল" },
  { value: "wed", label: "বুধ" },
  { value: "thu", label: "বৃহস্পতি" },
  { value: "fri", label: "শুক্র" },
];

function ImageUploadField({
  label,
  hint,
  sizeHint,
  file,
  existingUrl,
  onChange,
}: {
  label: string;
  hint: string;
  /** Rendered under the control in every state — `hint` only shows when empty,
   *  which is exactly when an admin editing an existing course cannot see it. */
  sizeHint: ImageKind;
  file: File | null;
  existingUrl?: string | null;
  onChange: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const displayUrl = previewUrl ?? existingUrl ?? null;

  return (
    <div>
      <label className="block pb-1.5 text-base font-medium text-blue-50">{label}</label>
      {displayUrl ? (
        <div className="relative overflow-hidden rounded-2xl border border-slate-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displayUrl} alt={label} className="h-40 w-full object-cover" />
          {!previewUrl && (
            <span className="absolute left-2 top-2 rounded-lg bg-slate-900/80 px-2 py-1 text-xs font-medium text-blue-50">
              বর্তমান ছবি
            </span>
          )}
          {previewUrl ? (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="absolute right-2 top-2 flex size-8 items-center justify-center rounded-lg bg-slate-900/80 text-white"
            >
              <X size={16} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="absolute right-2 top-2 rounded-lg bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-white"
            >
              পরিবর্তন করুন
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          />
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-slate-800 p-7 text-center">
          <Upload size={32} className="text-slate-400" strokeWidth={1.5} />
          <p className="pt-2 text-base font-medium text-blue-50">ছবি আপলোড করতে ক্লিক করুন</p>
          <p className="text-sm text-slate-400">{hint}</p>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg"
            className="hidden"
            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          />
        </label>
      )}
      <ImageSizeHint kind={sizeHint} />
    </div>
  );
}

function FileUploadField({
  label,
  hint,
  file,
  existingUrl,
  onChange,
}: {
  label: string;
  hint: string;
  file: File | null;
  existingUrl?: string | null;
  onChange: (file: File | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const existingFileName = existingUrl ? decodeURIComponent(existingUrl.split("/").pop() || existingUrl) : null;

  return (
    <div>
      <label className="block pb-1.5 text-base font-medium text-blue-50">{label}</label>
      {file ? (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-gray-800 p-4">
          <FileText size={24} className="shrink-0 text-blue-500" />
          <span className="flex-1 truncate text-sm text-blue-50">{file.name}</span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 text-slate-400"
          >
            <X size={16} />
          </button>
        </div>
      ) : existingUrl ? (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-gray-800 p-4">
          <FileText size={24} className="shrink-0 text-blue-500" />
          <a
            href={existingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 truncate text-sm text-blue-50 underline"
          >
            {existingFileName}
          </a>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="shrink-0 rounded-lg border border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300"
          >
            পরিবর্তন করুন
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          />
        </div>
      ) : (
        <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-slate-800 p-7 text-center">
          <Upload size={32} className="text-slate-400" strokeWidth={1.5} />
          <p className="pt-2 text-base font-medium text-blue-50">ফাইল আপলোড করতে ক্লিক করুন</p>
          <p className="text-sm text-slate-400">{hint}</p>
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => onChange(e.target.files?.[0] ?? null)}
          />
        </label>
      )}
    </div>
  );
}

export default function StepBasicInfo({
  value,
  onChange,
  files,
  onFilesChange,
  existingFiles,
  lockDeliveryMode = false,
  courseId,
}: Props) {
  const { isAdmin } = usePermissions();
  const { data: categoriesData, isLoading: categoriesLoading } = useGetCourseCategoriesQuery();
  const categories = Array.isArray(categoriesData) ? categoriesData : categoriesData?.results ?? [];
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  const set = <K extends keyof BasicInfo>(key: K, val: BasicInfo[K]) => {
    onChange({ ...value, [key]: val });
  };

  const setFile = <K extends keyof CourseFiles>(key: K, val: CourseFiles[K]) => {
    onFilesChange({ ...files, [key]: val });
  };
  const pricingPreview = offerPreview(value.price, value.discountAmount);

  return (
    <div className="flex flex-col gap-6">
      {isAdmin && <IncludedAccessField value={value} onChange={onChange} courseId={courseId} />}
      {isAdmin && <UnitOptionalField value={value} onChange={onChange} />}
      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <h2 className="text-xl font-bold leading-8 text-blue-50">মৌলিক তথ্য</h2>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">কোর্সের নাম</label>
          <input
            type="text"
            value={value.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="যেমন: HSC বাংলা প্রস্তুতি কোর্স"
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">সংক্ষিপ্ত বিবরণ</label>
          <AutoTextarea
            className="w-full resize-none rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
            maxRows={6}
            minRows={2}
            onChange={(next) => set("shortDescription", next)}
            placeholder="কোর্সে কী কী থাকবে তা সংক্ষেপে লিখুন"
            value={value.shortDescription}
          />
        </div>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">বিস্তারিত বিবরণ</label>
          <RichTextEditor
            placeholder="কোর্সটি নিয়ে বিস্তারিত লিখুন"
            onChange={(next) => set("fullDescription", next)}
            value={value.fullDescription}
          />
        </div>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">এই কোর্সটি কেন প্রয়োজন</label>
          <AutoTextarea
            className="w-full resize-none rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
            maxRows={14}
            minRows={3}
            onChange={(next) => set("whyNeeded", next)}
            placeholder="শিক্ষার্থীরা কেন এই কোর্সটি নেবে তা লিখুন"
            value={value.whyNeeded}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
          <div>
            <div className="flex items-center justify-between pb-1.5">
              <label className="block text-base font-medium text-blue-50">ক্যাটাগরি</label>
              <button
                type="button"
                onClick={() => setShowCategoryModal(true)}
                className="flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-bold text-blue-300 hover:bg-blue-500/20"
              >
                <FolderCog size={13} />
                ক্যাটাগরি ম্যানেজমেন্ট
              </button>
            </div>
            <select
              value={value.category}
              disabled={categoriesLoading}
              onChange={(e) => set("category", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3.5 text-base text-blue-50 focus:outline-none disabled:cursor-wait disabled:opacity-60"
            >
              <option value="">{categoriesLoading ? "ক্যাটাগরি লোড হচ্ছে..." : "নির্বাচন করুন"}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {!categoriesLoading && categories.length === 0 && (
              <p className="pt-1.5 text-xs text-amber-400">
                কোনো ক্যাটাগরি নেই। কোর্স তৈরি করতে আগে{" "}
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(true)}
                  className="font-bold underline"
                >
                  একটি ক্যাটাগরি যোগ করুন
                </button>
                ।
              </p>
            )}
          </div>

          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">স্তর</label>
            <select
              value={value.level}
              onChange={(e) => set("level", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3.5 text-base text-blue-50 focus:outline-none"
            >
              <option value="">নির্বাচন করুন</option>
              {levels.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <h2 className="text-xl font-bold leading-8 text-blue-50">কোর্সের ধরন</h2>
        <p className="mt-1 text-sm text-slate-400">
          অফলাইন ব্যাচে শিক্ষার্থীরা ক্লাস রুটিন, উপস্থিতি ও পরীক্ষার ফলাফল দেখবে।
        </p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              ["online", "অনলাইন কোর্স", "ভিডিও, লাইভ ক্লাস, MCQ পরীক্ষা"],
              ["offline", "অফলাইন ব্যাচ", "ক্লাসরুমে পড়ানো · রুটিন ও নম্বর"],
            ] as const
          ).map(([mode, label, hint]) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                if (!lockDeliveryMode) set("deliveryMode", mode);
              }}
              disabled={lockDeliveryMode && mode !== value.deliveryMode}
              className={`rounded-2xl border p-4 text-left transition-colors ${
                value.deliveryMode === mode
                  ? "border-blue-500 bg-blue-500/10"
                  : "border-slate-800 bg-gray-900/50 hover:border-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              }`}
            >
              <span className="block text-base font-semibold text-blue-50">{label}</span>
              <span className="mt-1 block text-sm text-slate-400">{hint}</span>
            </button>
          ))}
        </div>

        {value.deliveryMode === "offline" && (
          <div className="mt-5 flex flex-col gap-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-5 max-sm:p-4">
            <div>
              <h3 className="text-base font-bold text-blue-50">ক্লাসরুম ও যোগাযোগ</h3>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                শিক্ষার্থী যেন স্থানটি সহজে খুঁজে পায়, তাই শাখা, ঠিকানা ও ম্যাপ লিংক আলাদা করে দিন।
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">শাখা / ক্যাম্পাস</label>
                <input type="text" value={value.branchName} maxLength={120} onChange={(e) => set("branchName", e.target.value)} placeholder="যেমন: মিরপুর শাখা" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">রুম / ফ্লোর</label>
                <input type="text" value={value.roomNumber} maxLength={80} onChange={(e) => set("roomNumber", e.target.value)} placeholder="যেমন: ৩য় তলা, রুম ৩০২" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
              <div className="sm:col-span-2">
                <label className="block pb-1.5 text-sm font-medium text-blue-50">পূর্ণ ঠিকানা <span className="text-red-400">*</span></label>
                <input type="text" value={value.venue} maxLength={255} onChange={(e) => set("venue", e.target.value)} placeholder="বাড়ি/রোড, এলাকা, শহর" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
              <div className="sm:col-span-2">
                <label className="block pb-1.5 text-sm font-medium text-blue-50">Google Maps লিংক</label>
                <input type="url" value={value.mapUrl} onChange={(e) => set("mapUrl", e.target.value)} placeholder="https://maps.google.com/..." className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">যোগাযোগের ব্যক্তি</label>
                <input type="text" value={value.contactName} maxLength={120} onChange={(e) => set("contactName", e.target.value)} placeholder="নাম" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">যোগাযোগ নম্বর</label>
                <input type="tel" inputMode="tel" value={value.contactPhone} maxLength={20} onChange={(e) => set("contactPhone", e.target.value)} placeholder="01XXXXXXXXX" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
            </div>

            <div className="border-t border-slate-800 pt-5">
              <h3 className="text-base font-bold text-blue-50">সাপ্তাহিক সময়সূচি</h3>
              <div className="mt-3 grid grid-cols-4 gap-2 max-sm:grid-cols-3">
                {offlineClassDays.map((day) => {
                  const selected = value.classDays.includes(day.value);
                  return (
                    <button key={day.value} type="button" onClick={() => set("classDays", selected ? value.classDays.filter((item) => item !== day.value) : [...value.classDays, day.value])} className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${selected ? "border-emerald-500 bg-emerald-500/15 text-emerald-200" : "border-slate-800 bg-gray-900/40 text-slate-400 hover:text-blue-50"}`}>
                      {day.label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block pb-1.5 text-sm font-medium text-blue-50">শুরুর সময়</label>
                  <input type="time" value={value.classStartTime} onChange={(e) => set("classStartTime", e.target.value)} className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 focus:outline-none [color-scheme:dark]" />
                </div>
                <div>
                  <label className="block pb-1.5 text-sm font-medium text-blue-50">শেষের সময়</label>
                  <input type="time" value={value.classEndTime} onChange={(e) => set("classEndTime", e.target.value)} className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 focus:outline-none [color-scheme:dark]" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block pb-1.5 text-sm font-medium text-blue-50">সময়সূচির অতিরিক্ত নির্দেশনা</label>
                  <input type="text" value={value.scheduleText} maxLength={255} onChange={(e) => set("scheduleText", e.target.value)} placeholder="যেমন: সরকারি ছুটিতে ক্লাস বন্ধ" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">ভর্তির শেষ তারিখ</label>
                <input type="date" value={value.enrollmentDeadline} onChange={(e) => set("enrollmentDeadline", e.target.value)} className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 focus:outline-none [color-scheme:dark]" />
              </div>
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">ব্যাচ শেষের তারিখ</label>
                <input type="date" value={value.batchEndDate} onChange={(e) => set("batchEndDate", e.target.value)} className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 focus:outline-none [color-scheme:dark]" />
              </div>
              <div>
                <label className="block pb-1.5 text-sm font-medium text-blue-50">মোট আসন</label>
                <input type="number" min={1} value={value.seatCapacity} onChange={(e) => set("seatCapacity", e.target.value)} placeholder="যেমন: ৫০" className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-400 focus:outline-none" />
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <h2 className="text-xl font-bold leading-8 text-blue-50">মূল্য নির্ধারণ</h2>

        <label className="mt-5 flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={value.isFree}
            onChange={(e) => set("isFree", e.target.checked)}
            className="size-4 cursor-pointer accent-blue-500"
          />
          <span className="text-base font-medium text-blue-50">এটি একটি ফ্রি কোর্স</span>
        </label>

        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-800 bg-gray-900/50 p-4">
          <input
            type="checkbox"
            checked={value.verificationRequired}
            onChange={(e) => set("verificationRequired", e.target.checked)}
            className="mt-1 size-4 cursor-pointer accent-blue-500"
          />
          <span>
            <span className="block text-base font-semibold text-blue-50">
              ভর্তির পর অ্যাডমিন ভেরিফিকেশন লাগবে
            </span>
            <span className="mt-1 block text-sm leading-6 text-slate-400">
              চালু থাকলে পেমেন্টের পর শিক্ষার্থী কোর্সটি দেখবে, কিন্তু অ্যাডমিন অনুমোদন না দেওয়া পর্যন্ত খুলতে পারবে না।
            </span>
          </span>
        </label>

        {!value.isFree && (
          <div className="grid grid-cols-1 gap-6 pt-5 sm:grid-cols-2">
            <div>
              <label className="block pb-1.5 text-base font-medium text-blue-50">মূল দাম (৳)</label>
              <input
                type="number"
                value={value.price}
                onChange={(e) => set("price", e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
              />
            </div>

            <div>
              <label className="block pb-1.5 text-base font-medium text-blue-50">ডিসকাউন্ট এমাউন্ট (৳)</label>
              <input
                type="number"
                value={value.discountAmount}
                onChange={(e) => set("discountAmount", e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
              />
            </div>
            <div className="rounded-2xl border border-blue-500/20 bg-blue-500/10 p-4 text-sm leading-6 text-slate-300 sm:col-span-2">
              <span className="font-semibold text-blue-200">অটো হিসাব:</span>{" "}
              ছাড়ের পর দাম {formatBanglaMoney(pricingPreview.salePrice)} · ছাড়{" "}
              {formatBanglaMoney(pricingPreview.discountAmount)} (
              {pricingPreview.percent.toLocaleString("bn-BD", { maximumFractionDigits: 2 })}%
              ){pricingPreview.hasOffer ? ` · আগের দাম ${formatBanglaMoney(pricingPreview.oldPrice)}` : ""}
            </div>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <h2 className="text-xl font-bold leading-8 text-blue-50">সময়সূচি ও পরিসংখ্যান</h2>

        <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">মোট সময়কাল</label>
            <input
              type="text"
              value={value.duration}
              onChange={(e) => set("duration", e.target.value)}
              placeholder="যেমন: ৩০ ঘণ্টা"
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div />

          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">ব্যাচ শুরুর তারিখ</label>
            <input
              type="date"
              value={value.batchStartDate}
              onChange={(e) => set("batchStartDate", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70"
            />
          </div>

          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">ক্লাস শুরুর তারিখ</label>
            <input
              type="date"
              value={value.classStartDate}
              onChange={(e) => set("classStartDate", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:invert [&::-webkit-calendar-picker-indicator]:opacity-70"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-3">
          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">মোট ক্লাস</label>
            <input
              type="number"
              value={value.totalClasses}
              onChange={(e) => set("totalClasses", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
            />
          </div>

          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">মোট কুইজ</label>
            <input
              type="number"
              value={value.totalQuizzes}
              onChange={(e) => set("totalQuizzes", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
            />
          </div>

          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">মোট অ্যাসাইনমেন্ট</label>
            <input
              type="number"
              value={value.totalAssignments}
              onChange={(e) => set("totalAssignments", e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">
            নিষ্ক্রিয়তা রিমাইন্ডার (SMS)
          </label>
          <select
            value={value.inactivityReminderDays}
            onChange={(e) => set("inactivityReminderDays", e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 focus:outline-none"
          >
            <option value="0">বন্ধ</option>
            <option value="1">১ দিন নিষ্ক্রিয় থাকলে</option>
            <option value="2">২ দিন নিষ্ক্রিয় থাকলে</option>
            <option value="3">৩ দিন নিষ্ক্রিয় থাকলে</option>
          </select>
          <p className="pt-1.5 text-sm text-slate-400">
            শিক্ষার্থী এই কয়দিন কোর্সে না ঢুকলে স্বয়ংক্রিয়ভাবে SMS রিমাইন্ডার পাবে।
          </p>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold leading-8 text-blue-50">Telegram অ্যাসাইনমেন্ট গ্রুপ</h2>
            <p className="mt-1 text-sm text-slate-400">
              শিক্ষার্থীদের জন্য ইনভাইট লিংক সংরক্ষণ করুন। কানেক্ট কমান্ড পাঠানোর পর বট গ্রুপ আইডি শনাক্ত করে সংরক্ষণ করবে।
            </p>
          </div>
          {value.telegramGroupChatId ? (
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-500">
              সংযুক্ত
            </span>
          ) : (
            <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-500">
              সংযুক্ত নয়
            </span>
          )}
        </div>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">Telegram গ্রুপ ইনভাইট লিংক</label>
          <input
            type="url"
            value={value.telegramGroupLink}
            onChange={(e) => set("telegramGroupLink", e.target.value)}
            placeholder="https://t.me/+your-course-group"
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="mt-5 rounded-2xl border border-slate-800 bg-gray-900/50 p-4">
          <p className="text-sm font-semibold text-blue-50">গ্রুপ সংযোগ কমান্ড</p>
          {value.telegramGroupConnectCode ? (
            <>
              <code className="mt-2 block rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-emerald-400">
                /connect_course {value.telegramGroupConnectCode}
              </code>
              <p className="mt-2 text-xs text-slate-400">
                Telegram গ্রুপে @VaiyaderPathshala_bot যোগ করুন, তারপর সেই গ্রুপে এই কমান্ডটি পাঠান।
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-400">
              কানেক্ট কমান্ড তৈরি করতে আগে কোর্সের খসড়া সংরক্ষণ করুন।
            </p>
          )}
          {value.telegramGroupChatId ? (
            <p className="mt-3 text-xs text-slate-400">
              সংযুক্ত গ্রুপ: {value.telegramGroupTitle || "Telegram গ্রুপ"} · ID {value.telegramGroupChatId}
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.40)]">
        <div className="flex items-center gap-2.5">
          <ImageIcon size={20} className="text-blue-500" />
          <h2 className="text-xl font-bold leading-8 text-blue-50">মিডিয়া ও লিংক</h2>
        </div>

        <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
          <ImageUploadField
            label="থাম্বনেইল ছবি"
            hint="PNG, JPG (সর্বোচ্চ 5MB)"
            sizeHint="courseThumbnail"
            file={files.thumbnail}
            existingUrl={existingFiles?.thumbnail}
            onChange={(f) => setFile("thumbnail", f)}
          />
          <ImageUploadField
            label="কভার ইমেজ"
            hint="PNG, JPG (সর্বোচ্চ 5MB)"
            sizeHint="courseCover"
            file={files.coverImage}
            existingUrl={existingFiles?.coverImage}
            onChange={(f) => setFile("coverImage", f)}
          />
          <ImageUploadField
            label="প্রোমো ভিডিও থাম্বনেইল"
            hint="ভিডিও কার্ডে দেখানোর জন্য ছবি"
            sizeHint="courseThumbnail"
            file={files.promoVideoThumbnail}
            existingUrl={existingFiles?.promoVideoThumbnail}
            onChange={(f) => setFile("promoVideoThumbnail", f)}
          />
        </div>

        <div className="pt-6">
          <label className="block pb-1.5 text-base font-medium text-blue-50">প্রোমো ভিডিও (YouTube URL)</label>
          <input
            type="text"
            value={value.promoVideoUrl}
            onChange={(e) => set("promoVideoUrl", e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-6 pt-6 sm:grid-cols-2">
          <FileUploadField
            label="সিলেবাস পিডিএফ"
            hint="PDF ফাইল"
            file={files.syllabusPdf}
            existingUrl={existingFiles?.syllabusPdf}
            onChange={(f) => setFile("syllabusPdf", f)}
          />

          <div>
            <label className="block pb-1.5 text-base font-medium text-blue-50">সিলেবাস ড্রাইভ লিংক</label>
            <input
              type="text"
              value={value.syllabusDriveLink}
              onChange={(e) => set("syllabusDriveLink", e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-base text-blue-50 placeholder:text-slate-400 focus:outline-none"
            />
            <p className="mt-1.5 text-sm text-slate-400">পিডিএফ আপলোড না করলে বিকল্প হিসেবে ব্যবহার করুন</p>
          </div>
        </div>
      </section>

      {showCategoryModal && (
        <ManageCourseCategoriesModal onClose={() => setShowCategoryModal(false)} />
      )}
    </div>
  );
}
