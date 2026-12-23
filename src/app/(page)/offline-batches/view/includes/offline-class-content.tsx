"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  useDeleteClassVideoMutation, useDeleteClassMaterialMutation,
  type ClassMaterial, type ClassVideo, type CourseClass,
} from "@/redux/api/classesApi";
import ConfirmActionDialog from "@/components/confirm-action-dialog";
import { extractErrorMessage } from "@/lib/api-error";
import { ClassResourceForm, ClassVideoForm } from "./class-content-forms";

const TABS = [
  { key: "exams", label: "পরীক্ষা" },
  { key: "videos", label: "ভিডিও ক্লাস" },
  { key: "resources", label: "রিসোর্স" },
] as const;
type Tab = typeof TABS[number]["key"];
type Editor = { kind: "video"; item?: ClassVideo } | { kind: "resource"; item?: ClassMaterial };
type Removal = { kind: "video" | "resource"; id: number; title: string };

export default function OfflineClassContent({ courseClass, canManage, children }: {
  courseClass: CourseClass; canManage: boolean; children: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>("exams");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [removal, setRemoval] = useState<Removal | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteVideo, deletingVideo] = useDeleteClassVideoMutation();
  const [deleteMaterial, deletingMaterial] = useDeleteClassMaterialMutation();
  const busy = deletingVideo.isLoading || deletingMaterial.isLoading;
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const counts = {
    exams: courseClass.quizzes.filter((exam) => exam.mode === "offline").length,
    videos: courseClass.videos.length,
    resources: courseClass.class_materials.length,
  };

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index + TABS.length - 1) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    setTab(TABS[next].key);
    buttons.current[next]?.focus();
  }

  async function remove() {
    if (!removal || busy) return;
    setError(null);
    try {
      if (removal.kind === "video") await deleteVideo(removal.id).unwrap();
      else await deleteMaterial(removal.id).unwrap();
      setRemoval(null);
    } catch (cause) {
      setError(extractErrorMessage(cause));
      setRemoval(null);
    }
  }

  const rows = tab === "videos" ? courseClass.videos : courseClass.class_materials;
  return (
    <div className="mt-4 space-y-3">
      <div role="tablist" aria-label={`${courseClass.title} — বিষয়বস্তু`} className="flex gap-1.5">
        {TABS.map(({ key, label }, index) => (
          <button key={key} type="button" role="tab" id={`${id}-${key}`} aria-selected={tab === key}
            aria-controls={`${id}-${key}-panel`} tabIndex={tab === key ? 0 : -1}
            ref={(element) => { buttons.current[index] = element; }}
            onKeyDown={(event) => navigate(event, index)} onClick={() => setTab(key)}
            className={`min-h-10 flex-1 rounded-xl border px-2 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-blue-300 ${tab === key ? "border-blue-500/40 bg-blue-500/10 text-blue-100" : "border-slate-700 text-slate-400 hover:text-slate-100"}`}>
            {label} {counts[key] ? `(${counts[key].toLocaleString("bn-BD")})` : ""}
          </button>
        ))}
      </div>
      {error ? <p role="alert" className="text-xs text-red-300">{error}</p> : null}
      {TABS.map(({ key }) => (
        <div key={key} role="tabpanel" id={`${id}-${key}-panel`} aria-labelledby={`${id}-${key}`} hidden={tab !== key} tabIndex={0}>
          {key === "exams" ? children : key === tab ? (
            <div className="space-y-3">
              {canManage ? <button type="button" onClick={() => setEditor({ kind: key === "videos" ? "video" : "resource" })}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-blue-500 px-3 text-xs font-bold text-white hover:bg-blue-600">
                <Plus size={14} /> {key === "videos" ? "ভিডিও ক্লাস যোগ করুন" : "রিসোর্স যোগ করুন"}
              </button> : null}
              {rows.length ? <ul className="space-y-2">
                {rows.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/60 bg-black/10 p-3">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-sm font-semibold text-slate-100">{item.title}</p>
                      {"kind" in item ? <p className="mt-1 text-xs text-slate-500">{item.kind.toUpperCase()}</p> : null}
                    </div>
                    {canManage ? <div className="flex gap-2">
                      <button type="button" aria-label={`${item.title} এডিট`} onClick={() => setEditor("video_url" in item ? { kind: "video", item } : { kind: "resource", item })} className="rounded-lg border border-slate-700 p-2 text-slate-300 hover:bg-white/5"><Pencil size={14} /></button>
                      <button type="button" aria-label={`${item.title} মুছুন`} onClick={() => setRemoval({ kind: key === "videos" ? "video" : "resource", id: item.id, title: item.title })} className="rounded-lg border border-red-500/25 p-2 text-red-300 hover:bg-red-500/10"><Trash2 size={14} /></button>
                    </div> : null}
                  </li>
                ))}
              </ul> : <p className="rounded-xl border border-dashed border-slate-700 p-5 text-center text-xs text-slate-500">{key === "videos" ? "এই ক্লাসে এখনো কোনো ভিডিও ক্লাস যোগ করা হয়নি।" : "এই ক্লাসে এখনো কোনো রিসোর্স যোগ করা হয়নি।"}</p>}
            </div>
          ) : null}
        </div>
      ))}
      {editor?.kind === "video" ? <ClassVideoForm courseClass={courseClass} item={editor.item} onClose={() => setEditor(null)} /> : null}
      {editor?.kind === "resource" ? <ClassResourceForm courseClass={courseClass} item={editor.item} onClose={() => setEditor(null)} /> : null}
      <ConfirmActionDialog open={removal !== null} title="কনটেন্ট মুছবেন?"
        message={`“${removal?.title ?? ""}” এই ক্লাস থেকে মুছে যাবে।`} confirmLabel="মুছে ফেলুন" isLoading={busy}
        onClose={() => { if (!busy) setRemoval(null); }} onConfirm={remove} />
    </div>
  );
}
