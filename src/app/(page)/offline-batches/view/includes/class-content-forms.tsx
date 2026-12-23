"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import {
  useCreateClassVideoMutation, useUpdateClassVideoMutation,
  useCreateClassMaterialMutation, useUpdateClassMaterialMutation,
  type ClassMaterial, type ClassVideo, type CourseClass,
} from "@/redux/api/classesApi";
import { extractErrorMessage } from "@/lib/api-error";

const inputClass = "mt-1.5 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-blue-400";
const labelClass = "block text-xs font-semibold text-slate-400";

function ContentForm({ title, classTitle, busy, error, onClose, onSubmit, children }: {
  title: string; classTitle: string; busy: boolean; error: string | null;
  onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl backdrop:bg-slate-950/85">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="text-base font-bold">{title}</h2>
          <p className="mt-1 text-xs text-slate-400">ক্লাস: {classTitle}</p>
        </div>
        <button type="button" onClick={onClose} disabled={busy} aria-label="বন্ধ করুন" className="rounded-lg p-2 hover:bg-white/5 disabled:opacity-40"><X size={18} /></button>
      </div>
      <form onSubmit={onSubmit} className="mt-5 space-y-4">
        {error ? <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p> : null}
        <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">{children}</fieldset>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-bold disabled:opacity-50">বাতিল</button>
          <button type="submit" disabled={busy} className="rounded-xl bg-blue-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-600 disabled:opacity-50">{busy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}</button>
        </div>
      </form>
    </dialog>
  );
}

export function ClassVideoForm({ courseClass, item, onClose }: {
  courseClass: CourseClass; item?: ClassVideo; onClose: () => void;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [url, setUrl] = useState(item?.video_url ?? "");
  const [duration, setDuration] = useState(item?.duration ?? "");
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [create, creating] = useCreateClassVideoMutation();
  const [update, updating] = useUpdateClassVideoMutation();
  const busy = creating.isLoading || updating.isLoading;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    try {
      const data = new FormData();
      data.append("course_class", String(courseClass.id));
      data.append("title", title.trim());
      data.append("video_url", url.trim());
      data.append("duration", duration.trim());
      if (thumbnail) data.append("thumbnail", thumbnail);
      if (item) {
        await update({ id: item.id, courseClassId: courseClass.id, data }).unwrap();
      } else {
        data.append("source_type", "custom");
        data.append("order", String(Math.max(-1, ...courseClass.videos.map((video) => video.order)) + 1));
        await create(data).unwrap();
      }
      onClose();
    } catch (cause) {
      setError(extractErrorMessage(cause));
    }
  }

  return (
    <ContentForm title={item ? "ভিডিও ক্লাস এডিট" : "ভিডিও ক্লাস যোগ করুন"} classTitle={courseClass.title} busy={busy} error={error} onClose={onClose} onSubmit={save}>
      <label className={labelClass}>শিরোনাম<input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} /></label>
      <label className={labelClass}>ভিডিও লিংক<input required type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." className={inputClass} /></label>
      <label className={labelClass}>ভিডিওর দৈর্ঘ্য (ঐচ্ছিক)<input maxLength={40} value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="যেমন: ৪৫ মিনিট" className={inputClass} /></label>
      <label className={labelClass}>থাম্বনেইল (ঐচ্ছিক)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => setThumbnail(event.target.files?.[0] ?? null)} className={inputClass} /></label>
      {item?.thumbnail && !thumbnail ? <p className="text-xs text-slate-400">নতুন ছবি দিলে বর্তমান থাম্বনেইল বদলে যাবে।</p> : null}
    </ContentForm>
  );
}

export function ClassResourceForm({ courseClass, item, onClose }: {
  courseClass: CourseClass; item?: ClassMaterial; onClose: () => void;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [mode, setMode] = useState<"file" | "link">((item?.drive_link || item?.file_url) ? "link" : "file");
  const [url, setUrl] = useState(item?.drive_link || item?.file_url || "");
  const [file, setFile] = useState<File | null>(null);
  const [downloadable, setDownloadable] = useState(item?.downloadable ?? true);
  const [error, setError] = useState<string | null>(null);
  const [create, creating] = useCreateClassMaterialMutation();
  const [update, updating] = useUpdateClassMaterialMutation();
  const busy = creating.isLoading || updating.isLoading;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    try {
      const data = new FormData();
      data.append("course_class", String(courseClass.id));
      data.append("title", title.trim());
      data.append("downloadable", String(downloadable));
      data.append("drive_link", mode === "link" ? url.trim() : "");
      data.append("file_url", "");
      if (mode === "link") {
        data.append("kind", "link");
      } else {
        if (file) data.append("file", file);
        const extension = (file?.name || item?.file || "").split("?")[0].split(".").pop()?.toLowerCase();
        data.append("kind", extension === "pdf" ? "pdf" : ["jpg", "jpeg", "png", "webp"].includes(extension ?? "") ? "image" : "doc");
      }
      if (item) await update({ id: item.id, data }).unwrap();
      else await create(data).unwrap();
      onClose();
    } catch (cause) {
      setError(extractErrorMessage(cause));
    }
  }

  return (
    <ContentForm title={item ? "রিসোর্স এডিট" : "রিসোর্স যোগ করুন"} classTitle={courseClass.title} busy={busy} error={error} onClose={onClose} onSubmit={save}>
      <label className={labelClass}>শিরোনাম<input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} className={inputClass} /></label>
      <fieldset className="flex gap-5 text-xs text-slate-300">
        <legend className="mb-2 text-slate-400">রিসোর্সের ধরন</legend>
        <label className="flex items-center gap-2"><input type="radio" checked={mode === "file"} onChange={() => setMode("file")} /> ফাইল</label>
        <label className="flex items-center gap-2"><input type="radio" checked={mode === "link"} onChange={() => setMode("link")} /> লিংক</label>
      </fieldset>
      {mode === "link" ? (
        <label key="link" className={labelClass}>Drive বা অন্য লিংক<input required type="url" value={url} onChange={(event) => setUrl(event.target.value)} className={inputClass} placeholder="https://..." /></label>
      ) : (
        <label key="file" className={labelClass}>ফাইল<input required={!item?.file} type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className={inputClass} />
          {item?.file ? <span className="mt-2 block font-normal text-slate-500">নতুন ফাইল না দিলে বর্তমান ফাইল থাকবে।</span> : null}
        </label>
      )}
      <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={downloadable} onChange={(event) => setDownloadable(event.target.checked)} /> ডাউনলোড বাটন দেখান</label>
    </ContentForm>
  );
}
