"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderOpen, Paperclip, Pencil, PlayCircle, Plus, Trash2 } from "lucide-react";
import AdminDeleteButton from "@/components/admin-delete-button";
import { extractErrorMessage } from "@/lib/api-error";
import {
  useDeleteBatchLectureMutation,
  useDeleteBatchResourceMutation,
  useGetBatchLecturesQuery,
  useGetBatchResourcesQuery,
  useReorderBatchLecturesMutation,
  useReorderBatchResourcesMutation,
  useUpdateBatchLectureMutation,
  useUpdateBatchResourceMutation,
  type BatchLecture,
  type BatchResource,
} from "@/redux/api/examBatchContentApi";
import { KIND_LABEL, KindIcon, LectureFormModal, ResourceFormModal, formatBytes, videoHostLabel } from "./batch-content-forms";

const bn = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent sm:size-9";

type ResourceEditor = { lectureId: number | null; lectureTitle?: string; resource?: BatchResource };

function moved(ids: number[], index: number, step: -1 | 1): number[] {
  const next = [...ids];
  const target = index + step;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function HiddenBadge() {
  return <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">লুকানো</span>;
}

/** Lectures and resources of one exam batch, as the admin manages them. */
export default function BatchContentPanel({ batchId }: { batchId: number }) {
  const lectures = useGetBatchLecturesQuery(batchId);
  const resources = useGetBatchResourcesQuery(batchId);
  const [editingLecture, setEditingLecture] = useState<BatchLecture | "new" | null>(null);
  const [editingResource, setEditingResource] = useState<ResourceEditor | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [reorderLectures, { isLoading: reorderingLectures }] = useReorderBatchLecturesMutation();
  const [reorderResources, { isLoading: reorderingResources }] = useReorderBatchResourcesMutation();
  const [updateLecture] = useUpdateBatchLectureMutation();
  const [updateResource] = useUpdateBatchResourceMutation();
  const [deleteLecture] = useDeleteBatchLectureMutation();
  const [deleteResource] = useDeleteBatchResourceMutation();

  const run = async (action: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(extractErrorMessage(err));
    }
  };

  const lectureList = lectures.data ?? [];
  const resourceList = resources.data ?? [];

  const resourceRow = (item: BatchResource, siblings: BatchResource[], index: number, lectureId: number | null) => (
    <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-cyan-500/10 text-cyan-300">
        <KindIcon kind={item.kind} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-blue-50">{item.title}</p>
          {!item.is_visible ? <HiddenBadge /> : null}
        </div>
        <p className="truncate text-xs text-slate-500">
          {KIND_LABEL[item.kind]}
          {item.subject ? ` · ${item.subject}` : ""}
          {item.file_size ? ` · ${formatBytes(item.file_size)}` : ""}
        </p>
      </div>
      <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
        {item.open_url ? (
          <a href={item.open_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-lg border border-slate-700 px-3 text-xs font-bold text-cyan-100 hover:bg-white/5 sm:h-9">
            খুলুন
          </a>
        ) : null}
        <button type="button" className={iconButton} title="উপরে" aria-label="উপরে সরান" disabled={index === 0 || reorderingResources}
          onClick={() => run(() => reorderResources({ batchId, lecture: lectureId, ids: moved(siblings.map((s) => s.id), index, -1) }).unwrap())}>
          <ArrowUp size={15} />
        </button>
        <button type="button" className={iconButton} title="নিচে" aria-label="নিচে সরান" disabled={index === siblings.length - 1 || reorderingResources}
          onClick={() => run(() => reorderResources({ batchId, lecture: lectureId, ids: moved(siblings.map((s) => s.id), index, 1) }).unwrap())}>
          <ArrowDown size={15} />
        </button>
        <button type="button" className={iconButton} title={item.is_visible ? "লুকান" : "দেখান"} aria-label={item.is_visible ? "লুকান" : "দেখান"}
          onClick={() => run(() => updateResource({ id: item.id, batchId, data: { is_visible: !item.is_visible } }).unwrap())}>
          {item.is_visible ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
        <button type="button" className={iconButton} title="এডিট" aria-label="এডিট"
          onClick={() => setEditingResource({ lectureId, resource: item })}>
          <Pencil size={15} />
        </button>
        <AdminDeleteButton
          itemName={item.title}
          itemType={lectureId === null ? "রিসোর্স" : "ম্যাটেরিয়াল"}
          impact="শিক্ষার্থীরা আর এটি দেখতে পাবে না, ফাইলটিও মুছে যাবে।"
          className={`${iconButton} hover:border-red-500/40 hover:text-red-300`}
          title="মুছুন"
          onDelete={() => deleteResource({ id: item.id, batchId }).unwrap()}
        >
          <Trash2 size={15} />
        </AdminDeleteButton>
      </div>
    </li>
  );

  return (
    <>
      {actionError ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-400">{actionError}</p>
      ) : null}

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-blue-50">
            <PlayCircle size={20} className="text-cyan-400" />
            <h2 className="text-lg font-bold">ভিডিও ক্লাস</h2>
            <span className="text-sm text-slate-500">{bn(lectureList.length)} টি</span>
          </div>
          <button type="button" onClick={() => setEditingLecture("new")} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500">
            <Plus size={16} /> ভিডিও ক্লাস যোগ করুন
          </button>
        </div>

        {lectures.isLoading ? (
          <p className="mt-5 text-sm text-slate-400">লোড হচ্ছে…</p>
        ) : lectures.isError ? (
          <p className="mt-5 text-sm text-red-400">{extractErrorMessage(lectures.error)}</p>
        ) : lectureList.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-400">
            এখনো কোনো ভিডিও ক্লাস যোগ করা হয়নি। YouTube বা Facebook ভিডিওর link দিয়ে যোগ করুন।
          </p>
        ) : (
          <ol className="mt-5 flex flex-col gap-3">
            {lectureList.map((lecture, index) => {
              const host = lecture.video_url ? videoHostLabel(lecture.video_url) : null;
              return (
                <li key={lecture.id} className="rounded-2xl border border-slate-800 bg-slate-950/30 p-3 sm:p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-800 text-sm font-bold text-slate-300">{bn(index + 1)}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-bold text-blue-50">{lecture.title}</p>
                        {!lecture.is_visible ? <HiddenBadge /> : null}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {lecture.subject ? `${lecture.subject} · ` : ""}
                        {lecture.video_url ? (
                          <a href={lecture.video_url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline">
                            {host ?? "ভিডিও"} ভিডিও
                          </a>
                        ) : (
                          <span className="text-amber-300">ভিডিও link নেই</span>
                        )}
                        {` · ${bn(lecture.materials.length)} টি ম্যাটেরিয়াল`}
                      </p>
                    </div>
                    <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                      <button type="button" className={iconButton} title="উপরে" aria-label="উপরে সরান" disabled={index === 0 || reorderingLectures}
                        onClick={() => run(() => reorderLectures({ batchId, ids: moved(lectureList.map((l) => l.id), index, -1) }).unwrap())}>
                        <ArrowUp size={15} />
                      </button>
                      <button type="button" className={iconButton} title="নিচে" aria-label="নিচে সরান" disabled={index === lectureList.length - 1 || reorderingLectures}
                        onClick={() => run(() => reorderLectures({ batchId, ids: moved(lectureList.map((l) => l.id), index, 1) }).unwrap())}>
                        <ArrowDown size={15} />
                      </button>
                      <button type="button" className={iconButton} title={lecture.is_visible ? "লুকান" : "দেখান"} aria-label={lecture.is_visible ? "লুকান" : "দেখান"}
                        onClick={() => run(() => updateLecture({ id: lecture.id, batchId, data: { is_visible: !lecture.is_visible } }).unwrap())}>
                        {lecture.is_visible ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                      <button type="button" className={iconButton} title="এডিট" aria-label="এডিট" onClick={() => setEditingLecture(lecture)}>
                        <Pencil size={15} />
                      </button>
                      <button type="button" onClick={() => setEditingResource({ lectureId: lecture.id, lectureTitle: lecture.title })}
                        className="order-last inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/30 px-3 text-xs font-bold text-cyan-100 hover:bg-white/5 sm:order-none sm:w-auto">
                        <Paperclip size={14} /> ম্যাটেরিয়াল যোগ
                      </button>
                      <AdminDeleteButton
                        itemName={lecture.title}
                        itemType="ভিডিও ক্লাস"
                        impact="ভিডিও ক্লাসের সাথে এর সব ম্যাটেরিয়াল ও ফাইলও মুছে যাবে।"
                        className={`${iconButton} hover:border-red-500/40 hover:text-red-300`}
                        title="মুছুন"
                        onDelete={() => deleteLecture({ id: lecture.id, batchId }).unwrap()}
                      >
                        <Trash2 size={15} />
                      </AdminDeleteButton>
                    </div>
                  </div>
                  {lecture.materials.length > 0 ? (
                    <ul className="mt-3 flex flex-col gap-2 pl-0 sm:pl-12">
                      {lecture.materials.map((m, i) => resourceRow(m, lecture.materials, i, lecture.id))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-blue-50">
            <FolderOpen size={20} className="text-cyan-400" />
            <h2 className="text-lg font-bold">রিসোর্স</h2>
            <span className="text-sm text-slate-500">{bn(resourceList.length)} টি</span>
          </div>
          <button type="button" onClick={() => setEditingResource({ lectureId: null })} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500">
            <Plus size={16} /> রিসোর্স যোগ করুন
          </button>
        </div>
        {resources.isLoading ? (
          <p className="mt-5 text-sm text-slate-400">লোড হচ্ছে…</p>
        ) : resources.isError ? (
          <p className="mt-5 text-sm text-red-400">{extractErrorMessage(resources.error)}</p>
        ) : resourceList.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-400">
            এখনো কোনো রিসোর্স নেই। PDF, Word, ছবি বা Drive link যোগ করুন।
          </p>
        ) : (
          <ul className="mt-5 flex flex-col gap-2">
            {resourceList.map((r, i) => resourceRow(r, resourceList, i, null))}
          </ul>
        )}
      </section>

      {editingLecture ? (
        <LectureFormModal
          batchId={batchId}
          lecture={editingLecture === "new" ? undefined : editingLecture}
          onClose={() => setEditingLecture(null)}
        />
      ) : null}
      {editingResource ? (
        <ResourceFormModal
          batchId={batchId}
          lectureId={editingResource.lectureId}
          lectureTitle={editingResource.lectureTitle}
          resource={editingResource.resource}
          onClose={() => setEditingResource(null)}
        />
      ) : null}
    </>
  );
}
