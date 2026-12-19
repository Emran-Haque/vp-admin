"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderOpen, Pencil, PlayCircle, Plus, Trash2, X } from "lucide-react";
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
import {
  KIND_LABEL,
  KindIcon,
  LectureFormModal,
  ResourceFormModal,
  formatBytes,
  videoHostLabel,
  type ExamRef,
} from "./batch-content-forms";

const bn = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent sm:size-9";

function moved(ids: number[], index: number, step: -1 | 1): number[] {
  const next = [...ids];
  const target = index + step;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function HiddenBadge() {
  return <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">লুকানো</span>;
}

/** The batch's video classes and resources, fetched once and split by routine exam. */
export function useBatchContentByExam(batchId: number) {
  const lectures = useGetBatchLecturesQuery(batchId);
  const resources = useGetBatchResourcesQuery(batchId);
  return {
    lectures,
    resources,
    videosOf: (batchExamId: number) => (lectures.data ?? []).filter((l) => l.batch_exam === batchExamId),
    resourcesOf: (batchExamId: number) => (resources.data ?? []).filter((r) => r.batch_exam === batchExamId),
  };
}

/** The routine row's way in: how many video classes and resources the exam has. */
export function ExamContentButton({
  videos,
  resources,
  onClick,
}: {
  videos: number;
  resources: number;
  onClick: () => void;
}) {
  const empty = videos + resources === 0;
  return (
    <button
      type="button"
      onClick={onClick}
      title="ভিডিও ক্লাস ও রিসোর্স"
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-bold ${
        empty
          ? "border-dashed border-slate-700 text-slate-400 hover:bg-white/5"
          : "border-cyan-500/30 bg-cyan-500/10 text-cyan-100 hover:bg-cyan-500/20"
      }`}
    >
      {empty ? (
        <>
          <Plus size={14} /> যোগ করুন
        </>
      ) : (
        <>
          <span className="inline-flex items-center gap-1"><PlayCircle size={14} /> {bn(videos)}</span>
          <span className="inline-flex items-center gap-1"><FolderOpen size={14} /> {bn(resources)}</span>
        </>
      )}
    </button>
  );
}

/** One exam's video classes and resources, as the admin manages them. */
export default function ExamContentModal({
  batchId,
  exam,
  onClose,
}: {
  batchId: number;
  exam: ExamRef;
  onClose: () => void;
}) {
  const { lectures, resources, videosOf, resourcesOf } = useBatchContentByExam(batchId);
  const [editingLecture, setEditingLecture] = useState<BatchLecture | "new" | null>(null);
  const [editingResource, setEditingResource] = useState<BatchResource | "new" | null>(null);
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

  const videoList = videosOf(exam.batchExamId);
  const resourceList = resourcesOf(exam.batchExamId);
  const batchExamId = exam.batchExamId;

  const sectionHead = (icon: React.ReactNode, title: string, count: number, addLabel: string, onAdd: () => void) => (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-blue-50">
        {icon}
        <h4 className="text-base font-bold">{title}</h4>
        <span className="text-sm text-slate-500">{bn(count)} টি</span>
      </div>
      <button type="button" onClick={onAdd} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-blue-500">
        <Plus size={16} /> {addLabel}
      </button>
    </div>
  );

  const nothingYet = (text: string) => (
    <p className="mt-4 rounded-2xl border border-dashed border-slate-700 p-5 text-center text-sm text-slate-400">{text}</p>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-cyan-300">ভিডিও ক্লাস ও রিসোর্স</p>
            <h3 className="truncate text-base font-bold text-blue-50">{exam.title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="grid size-8 shrink-0 place-items-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-5 sm:p-6">
          {actionError ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-400">{actionError}</p>
          ) : null}

          <section>
            {sectionHead(<PlayCircle size={18} className="text-cyan-400" />, "ভিডিও ক্লাস", videoList.length, "ভিডিও ক্লাস যোগ", () => setEditingLecture("new"))}
            {lectures.isLoading ? (
              <p className="mt-4 text-sm text-slate-400">লোড হচ্ছে…</p>
            ) : lectures.isError ? (
              <p className="mt-4 text-sm text-red-400">{extractErrorMessage(lectures.error)}</p>
            ) : videoList.length === 0 ? (
              nothingYet("এখনো কোনো ভিডিও ক্লাস যোগ করা হয়নি। YouTube বা Facebook ভিডিওর link দিয়ে যোগ করুন।")
            ) : (
              <ol className="mt-4 flex flex-col gap-2">
                {videoList.map((video, index) => {
                  const host = video.video_url ? videoHostLabel(video.video_url) : null;
                  const ids = videoList.map((v) => v.id);
                  return (
                    <li key={video.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/40 px-3 py-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-800 text-sm font-bold text-slate-300">{bn(index + 1)}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-blue-50">{video.title}</p>
                          {!video.is_visible ? <HiddenBadge /> : null}
                        </div>
                        <p className="truncate text-xs text-slate-500">
                          {video.video_url ? (
                            <a href={video.video_url} target="_blank" rel="noopener noreferrer" className="text-cyan-300 hover:underline">
                              {host ?? "ভিডিও"} ভিডিও
                            </a>
                          ) : (
                            <span className="text-amber-300">ভিডিও link নেই</span>
                          )}
                        </p>
                      </div>
                      <div className="flex w-full flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                        <button type="button" className={iconButton} title="উপরে" aria-label="উপরে সরান" disabled={index === 0 || reorderingLectures}
                          onClick={() => run(() => reorderLectures({ batchId, batchExamId, ids: moved(ids, index, -1) }).unwrap())}>
                          <ArrowUp size={15} />
                        </button>
                        <button type="button" className={iconButton} title="নিচে" aria-label="নিচে সরান" disabled={index === ids.length - 1 || reorderingLectures}
                          onClick={() => run(() => reorderLectures({ batchId, batchExamId, ids: moved(ids, index, 1) }).unwrap())}>
                          <ArrowDown size={15} />
                        </button>
                        <button type="button" className={iconButton} title={video.is_visible ? "লুকান" : "দেখান"} aria-label={video.is_visible ? "লুকান" : "দেখান"}
                          onClick={() => run(() => updateLecture({ id: video.id, batchId, data: { is_visible: !video.is_visible } }).unwrap())}>
                          {video.is_visible ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        <button type="button" className={iconButton} title="এডিট" aria-label="এডিট" onClick={() => setEditingLecture(video)}>
                          <Pencil size={15} />
                        </button>
                        <AdminDeleteButton
                          itemName={video.title}
                          itemType="ভিডিও ক্লাস"
                          impact="শিক্ষার্থীরা আর এই ভিডিও ক্লাসটি দেখতে পাবে না।"
                          className={`${iconButton} hover:border-red-500/40 hover:text-red-300`}
                          title="মুছুন"
                          onDelete={() => deleteLecture({ id: video.id, batchId }).unwrap()}
                        >
                          <Trash2 size={15} />
                        </AdminDeleteButton>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <section>
            {sectionHead(<FolderOpen size={18} className="text-cyan-400" />, "রিসোর্স", resourceList.length, "রিসোর্স যোগ", () => setEditingResource("new"))}
            {resources.isLoading ? (
              <p className="mt-4 text-sm text-slate-400">লোড হচ্ছে…</p>
            ) : resources.isError ? (
              <p className="mt-4 text-sm text-red-400">{extractErrorMessage(resources.error)}</p>
            ) : resourceList.length === 0 ? (
              nothingYet("এখনো কোনো রিসোর্স যোগ করা হয়নি। PDF, Word, ছবি বা Drive link যোগ করুন।")
            ) : (
              <ul className="mt-4 flex flex-col gap-2">
                {resourceList.map((item, index) => {
                  const ids = resourceList.map((r) => r.id);
                  return (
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
                          onClick={() => run(() => reorderResources({ batchId, batchExamId, ids: moved(ids, index, -1) }).unwrap())}>
                          <ArrowUp size={15} />
                        </button>
                        <button type="button" className={iconButton} title="নিচে" aria-label="নিচে সরান" disabled={index === ids.length - 1 || reorderingResources}
                          onClick={() => run(() => reorderResources({ batchId, batchExamId, ids: moved(ids, index, 1) }).unwrap())}>
                          <ArrowDown size={15} />
                        </button>
                        <button type="button" className={iconButton} title={item.is_visible ? "লুকান" : "দেখান"} aria-label={item.is_visible ? "লুকান" : "দেখান"}
                          onClick={() => run(() => updateResource({ id: item.id, batchId, data: { is_visible: !item.is_visible } }).unwrap())}>
                          {item.is_visible ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                        <button type="button" className={iconButton} title="এডিট" aria-label="এডিট" onClick={() => setEditingResource(item)}>
                          <Pencil size={15} />
                        </button>
                        <AdminDeleteButton
                          itemName={item.title}
                          itemType="রিসোর্স"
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
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      {editingLecture ? (
        <LectureFormModal
          batchId={batchId}
          exam={exam}
          lecture={editingLecture === "new" ? undefined : editingLecture}
          onClose={() => setEditingLecture(null)}
        />
      ) : null}
      {editingResource ? (
        <ResourceFormModal
          batchId={batchId}
          exam={exam}
          resource={editingResource === "new" ? undefined : editingResource}
          onClose={() => setEditingResource(null)}
        />
      ) : null}
    </div>
  );
}
