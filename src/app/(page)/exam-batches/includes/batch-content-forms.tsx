"use client";

import { useRef, useState } from "react";
import { AlertTriangle, FileText, Image as ImageIcon, Link2, PlayCircle, UploadCloud, X } from "lucide-react";
import { extractErrorMessage } from "@/lib/api-error";
import { uploadWithProgress, type UploadError, type UploadHandle } from "@/lib/upload-with-progress";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import {
  examBatchContentApi,
  examBatchContentTag,
  useCreateBatchLectureMutation,
  useUpdateBatchLectureMutation,
  useUpdateBatchResourceMutation,
  type BatchLecture,
  type BatchResource,
  type BatchResourceKind,
} from "@/redux/api/examBatchContentApi";

export const fieldClass =
  "w-full rounded-xl border border-slate-800 bg-gray-800 px-4 py-3 text-sm text-blue-50 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/40";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export const KIND_LABEL: Record<BatchResourceKind, string> = {
  pdf: "PDF",
  doc: "Word",
  image: "ছবি",
  link: "Link",
};

const KIND_ACCEPT: Record<Exclude<BatchResourceKind, "link">, { accept: string; extensions: string[]; error: string }> = {
  pdf: { accept: ".pdf,application/pdf", extensions: ["pdf"], error: "শুধু PDF ফাইল দিন।" },
  doc: { accept: ".doc,.docx", extensions: ["doc", "docx"], error: "শুধু Word ফাইল (.doc বা .docx) দিন।" },
  image: { accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp", extensions: ["jpg", "jpeg", "png", "webp"], error: "শুধু JPG, PNG বা WEBP ছবি দিন।" },
};

const VIDEO_HOSTS = ["youtube.com", "youtu.be", "facebook.com", "fb.watch", "drive.google.com", "vimeo.com"];

export function videoHostLabel(url: string): string | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    const match = VIDEO_HOSTS.find((h) => host === h || host.endsWith(`.${h}`));
    if (!match) return null;
    if (match.startsWith("youtu")) return "YouTube";
    if (match === "facebook.com" || match === "fb.watch") return "Facebook";
    if (match === "drive.google.com") return "Google Drive";
    return "Vimeo";
  } catch {
    return null;
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function KindIcon({ kind, size = 16 }: { kind: BatchResourceKind; size?: number }) {
  if (kind === "link") return <Link2 size={size} />;
  if (kind === "image") return <ImageIcon size={size} />;
  return <FileText size={size} />;
}

function ModalShell({
  title,
  icon,
  onClose,
  footer,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="flex max-h-[92vh] w-full max-w-[560px] flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-bold text-blue-50">
            {icon} {title}
          </h3>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="grid size-8 place-items-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10">
            <X size={16} />
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-6">{children}</div>
        <div className="flex justify-end gap-2.5 border-t border-slate-800 px-6 py-4">{footer}</div>
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-500" />
      <p className="text-xs text-red-400">{message}</p>
    </div>
  );
}

function VisibleToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 rounded-xl border border-slate-700 p-3 text-sm text-blue-50">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      শিক্ষার্থীরা দেখতে পাবে
    </label>
  );
}

const cancelClass = "rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-2.5 text-sm font-bold text-slate-300 hover:bg-white/5";
const saveClass = "inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-50";

/** Add or edit one lecture: a name, a video link and an optional note. */
export function LectureFormModal({
  batchId,
  lecture,
  onClose,
}: {
  batchId: number;
  lecture?: BatchLecture;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(lecture?.title ?? "");
  const [subject, setSubject] = useState(lecture?.subject ?? "");
  const [videoUrl, setVideoUrl] = useState(lecture?.video_url ?? "");
  const [description, setDescription] = useState(lecture?.description ?? "");
  const [visible, setVisible] = useState(lecture?.is_visible ?? true);
  const [error, setError] = useState<string | null>(null);
  const [createLecture, { isLoading: creating }] = useCreateBatchLectureMutation();
  const [updateLecture, { isLoading: updating }] = useUpdateBatchLectureMutation();
  const busy = creating || updating;

  const trimmedUrl = videoUrl.trim();
  const host = trimmedUrl ? videoHostLabel(trimmedUrl) : null;
  const urlProblem = trimmedUrl && !host ? "YouTube, Facebook, Google Drive বা Vimeo ভিডিওর link দিন।" : null;

  const save = async () => {
    if (!title.trim()) return setError("ভিডিও ক্লাসের নাম দিন।");
    if (urlProblem) return setError(urlProblem);
    setError(null);
    const data = {
      title: title.trim(),
      subject: subject.trim(),
      video_url: trimmedUrl,
      description: description.trim(),
      is_visible: visible,
    };
    try {
      if (lecture) await updateLecture({ id: lecture.id, batchId, data }).unwrap();
      else await createLecture({ ...data, batch: batchId }).unwrap();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <ModalShell
      title={lecture ? "ভিডিও ক্লাস এডিট" : "নতুন ভিডিও ক্লাস"}
      icon={<PlayCircle size={18} className="text-cyan-400" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={cancelClass}>বাতিল</button>
          <button type="button" onClick={save} disabled={busy || !title.trim()} className={saveClass}>
            {busy ? "সংরক্ষণ হচ্ছে…" : lecture ? "সংরক্ষণ করুন" : "যোগ করুন"}
          </button>
        </>
      }
    >
      <ErrorBox message={error} />
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-400">ভিডিও ক্লাসের নাম *</label>
        <input className={fieldClass} placeholder="যেমন: পদার্থবিজ্ঞান - ভেক্টর (পর্ব ১)" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-400">বিষয়</label>
        <input className={fieldClass} placeholder="যেমন: পদার্থবিজ্ঞান" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} />
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-400">ভিডিওর link</label>
        <input className={fieldClass} placeholder="https://youtu.be/..." value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} inputMode="url" />
        <p className={`mt-1.5 text-xs ${urlProblem ? "text-red-400" : "text-slate-500"}`}>
          {urlProblem ?? (host ? `${host} ভিডিও · শিক্ষার্থীরা সাইটের ভেতরেই দেখবে` : "YouTube-এ ভিডিওটি Unlisted রেখে link দিন। ভিডিও ফাইল এখানে upload করা যায় না।")}
        </p>
      </div>
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-400">বিবরণ</label>
        <textarea className={`${fieldClass} min-h-24`} placeholder="এই ক্লাসে কী আছে (ঐচ্ছিক)" value={description} onChange={(e) => setDescription(e.target.value)} />
      </div>
      <VisibleToggle value={visible} onChange={setVisible} />
      <p className="text-xs text-slate-500">PDF বা শিট যোগ করতে ভিডিও ক্লাস সংরক্ষণের পর &quot;ম্যাটেরিয়াল&quot; বাটন চাপুন।</p>
    </ModalShell>
  );
}

/**
 * Add or edit a batch resource, or a lecture's material (`lectureId` set).
 * Files go up through XMLHttpRequest so the admin sees a percentage.
 */
export function ResourceFormModal({
  batchId,
  lectureId = null,
  lectureTitle,
  resource,
  onClose,
}: {
  batchId: number;
  lectureId?: number | null;
  lectureTitle?: string;
  resource?: BatchResource;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);
  const [updateResource, { isLoading: updating }] = useUpdateBatchResourceMutation();
  const [title, setTitle] = useState(resource?.title ?? "");
  const [subject, setSubject] = useState(resource?.subject ?? "");
  const [kind, setKind] = useState<BatchResourceKind>(resource?.kind ?? "pdf");
  const [link, setLink] = useState(resource?.link ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [visible, setVisible] = useState(resource?.is_visible ?? true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const upload = useRef<UploadHandle<BatchResource> | null>(null);
  const uploading = progress !== null;
  const busy = uploading || updating;

  const isLink = kind === "link";
  const keepsFile = Boolean(resource && resource.kind === kind && !isLink && resource.file_name);
  const isMaterial = lectureId !== null;

  const chooseFile = (picked: File | undefined) => {
    setError(null);
    if (!picked || isLink) return;
    const rule = KIND_ACCEPT[kind];
    const ext = picked.name.split(".").pop()?.toLowerCase() ?? "";
    if (!rule.extensions.includes(ext)) return setError(rule.error);
    if (picked.size > MAX_FILE_BYTES) return setError("ফাইলটি ২০ MB-এর মধ্যে হতে হবে।");
    setFile(picked);
    if (!title.trim()) setTitle(picked.name.replace(/\.[^.]+$/, ""));
  };

  const close = () => {
    if (uploading) {
      upload.current?.abort();
      // The file may already have reached the server before the cancel; show
      // whatever it kept rather than a list that is quietly out of date.
      dispatch(examBatchContentApi.util.invalidateTags([examBatchContentTag(batchId)]));
    }
    onClose();
  };

  const save = async () => {
    if (!title.trim()) return setError("নাম দিন।");
    if (isLink && !link.trim()) return setError("Link দিন।");
    if (!isLink && !file && !keepsFile) return setError("ফাইল বাছাই করুন।");
    setError(null);
    const fields = {
      title: title.trim(),
      subject: isMaterial ? "" : subject.trim(),
      kind,
      is_visible: visible,
    };
    try {
      if (file) {
        const form = new FormData();
        Object.entries(fields).forEach(([key, value]) => form.append(key, String(value)));
        if (!resource) {
          form.append("batch", String(batchId));
          if (lectureId !== null) form.append("lecture", String(lectureId));
        }
        form.append("file", file);
        setProgress(0);
        upload.current = uploadWithProgress<BatchResource>({
          method: resource ? "PATCH" : "POST",
          path: resource ? `admin/exam-batch-resources/${resource.id}/` : "admin/exam-batch-resources/",
          form,
          token,
          onProgress: setProgress,
        });
        await upload.current.promise;
        dispatch(examBatchContentApi.util.invalidateTags([examBatchContentTag(batchId)]));
      } else if (resource) {
        await updateResource({ id: resource.id, batchId, data: { ...fields, link: isLink ? link.trim() : "" } }).unwrap();
      } else {
        // A new link: nothing to upload, so a plain JSON request will do.
        const form = new FormData();
        Object.entries({ ...fields, link: link.trim(), batch: batchId }).forEach(([key, value]) => form.append(key, String(value)));
        if (lectureId !== null) form.append("lecture", String(lectureId));
        setProgress(0);
        upload.current = uploadWithProgress<BatchResource>({
          method: "POST", path: "admin/exam-batch-resources/", form, token, onProgress: setProgress,
        });
        await upload.current.promise;
        dispatch(examBatchContentApi.util.invalidateTags([examBatchContentTag(batchId)]));
      }
      onClose();
    } catch (err) {
      setProgress(null);
      if ((err as UploadError)?.status === "ABORTED") return;
      setError(extractErrorMessage(err));
    }
  };

  const heading = resource
    ? isMaterial ? "ম্যাটেরিয়াল এডিট" : "রিসোর্স এডিট"
    : isMaterial ? "নতুন ম্যাটেরিয়াল" : "নতুন রিসোর্স";

  return (
    <ModalShell
      title={heading}
      icon={<UploadCloud size={18} className="text-cyan-400" />}
      onClose={close}
      footer={
        <>
          <button type="button" onClick={close} className={cancelClass}>{uploading ? "Upload বাতিল" : "বাতিল"}</button>
          <button type="button" onClick={save} disabled={busy || !title.trim()} className={saveClass}>
            {uploading ? `আপলোড হচ্ছে ${progress}%` : updating ? "সংরক্ষণ হচ্ছে…" : resource ? "সংরক্ষণ করুন" : "যোগ করুন"}
          </button>
        </>
      }
    >
      {isMaterial && lectureTitle ? (
        <p className="rounded-xl bg-cyan-500/10 px-3 py-2 text-xs text-cyan-200">ভিডিও ক্লাস: {lectureTitle}</p>
      ) : null}
      <ErrorBox message={error} />

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-400">ধরন</label>
        <div className="grid grid-cols-4 gap-1.5 max-[420px]:grid-cols-2" role="radiogroup">
          {(Object.keys(KIND_LABEL) as BatchResourceKind[]).map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={kind === value}
              disabled={busy}
              onClick={() => {
                setKind(value);
                setFile(null);
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-bold ${
                kind === value ? "border-cyan-500 bg-cyan-500/15 text-cyan-100" : "border-slate-700 text-slate-300 hover:bg-white/5"
              }`}
            >
              <KindIcon kind={value} size={15} /> {KIND_LABEL[value]}
            </button>
          ))}
        </div>
      </div>

      {isLink ? (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-400">Link *</label>
          <input className={fieldClass} placeholder="https://drive.google.com/..." value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" />
          <p className="mt-1.5 text-xs text-slate-500">Google Drive-এর link হলে &quot;Anyone with the link&quot; দেখতে পারে এমন রাখুন।</p>
        </div>
      ) : (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-400">ফাইল *</label>
          <label className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-dashed px-4 py-5 text-center ${busy ? "pointer-events-none opacity-60" : "border-slate-700 hover:bg-white/5"}`}>
            <UploadCloud size={22} className="text-cyan-400" />
            <span className="text-sm font-semibold text-blue-50">
              {file ? file.name : keepsFile ? `বর্তমান: ${resource?.file_name}` : `${KIND_LABEL[kind]} ফাইল বাছাই করুন`}
            </span>
            <span className="text-xs text-slate-500">
              {file ? formatBytes(file.size) : keepsFile ? "বদলাতে চাইলে নতুন ফাইল বাছাই করুন" : "সর্বোচ্চ ২০ MB"}
            </span>
            <input
              type="file"
              className="sr-only"
              accept={KIND_ACCEPT[kind as Exclude<BatchResourceKind, "link">].accept}
              onChange={(e) => {
                chooseFile(e.currentTarget.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </label>
        </div>
      )}

      {uploading ? (
        <div aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-cyan-500 transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-slate-400">
            {progress === 100 ? "সার্ভারে সংরক্ষণ হচ্ছে…" : `আপলোড হচ্ছে ${progress}% · পাতা বন্ধ করবেন না`}
          </p>
        </div>
      ) : null}

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-400">নাম *</label>
        <input className={fieldClass} placeholder="যেমন: ভেক্টর - ক্লাস শিট" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} disabled={busy} />
      </div>
      {!isMaterial ? (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-400">বিষয়</label>
          <input className={fieldClass} placeholder="যেমন: রসায়ন" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} disabled={busy} />
        </div>
      ) : null}
      <VisibleToggle value={visible} onChange={setVisible} />
    </ModalShell>
  );
}
