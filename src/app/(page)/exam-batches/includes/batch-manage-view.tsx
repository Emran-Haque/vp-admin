"use client";

import StudentAvatar from "@/components/student-avatar";
import CopyShareLinkButton from "@/components/copy-share-link-button";
import ExamResultMenu, { ResultStatusBadge, type ResultMenuExam } from "@/components/exam-result-menu";
import { batchShareUrl } from "@/lib/share-links";
import { useState } from "react";
import { formatMarks } from "@/lib/marks";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import {
  examsApi,
  useGetExamBatchQuery,
  useGetExamBatchEnrollmentsQuery,
  useDeleteExamMutation,
  useUpdateExamBatchEnrollmentStatusMutation,
  type ExamBatch,
  type ExamBatchEnrollment,
  type ExamBatchEnrollmentAction,
  type ExamBatchExam,
} from "@/redux/api/examsApi";
import ConfirmActionDialog from "@/components/confirm-action-dialog";
import { extractErrorMessage } from "@/lib/api-error";
import { useAppDispatch } from "@/redux/hooks";
import BulkEnrollmentImport from "@/app/(page)/courses/view/includes/bulk-enrollment-import";
import EnrollmentCsvDownloadButton from "@/components/enrollment-csv-download-button";
import { PageLoader } from "@/components/loaders";
import ErrorState from "@/components/error-state";
import AdminDeleteButton from "@/components/admin-delete-button";
import AddRoutineExamModal from "./add-routine-exam-modal";
import RoutineCsvImport from "./routine-csv-import";
import RoutineMcqEditor from "./routine-mcq-editor";
import JoinRequestsPanel from "./join-requests-panel";
import ExamContentModal, { ExamContentButton, useBatchContentByExam } from "./batch-content-panel";
import EditRoutineExamModal from "./edit-routine-exam-modal";
import StudentNameLink from "@/components/student-name-link";

const bn = (n: number | string) => String(n).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);

function formatSchedule(item: ExamBatchExam): string {
  if (!item.exam_date && !item.start_time) return "সময় নির্ধারিত নয়";
  const date = item.exam_date || (item.start_time ? item.start_time.slice(0, 10) : "");
  const time = item.start_time ? new Date(item.start_time).toLocaleTimeString("bn-BD", { hour: "2-digit", minute: "2-digit" }) : "";
  return `${date}${time ? ` · ${time}` : ""}`;
}

function formatDeadline(item: ExamBatchExam): string {
  if (!item.end_time) return "";
  try {
    return new Date(item.end_time).toLocaleString("bn-BD", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

/** Full-screen manage view for one batch: routine table (with each exam's video
 *  classes and resources) + CSV/manual add + students. */
export default function BatchManageView({
  batchId,
  onBack,
  onEditBatch,
  initialShowJoinRequests = false,
}: {
  batchId: number;
  onBack: () => void;
  onEditBatch: (batch: ExamBatch) => void;
  /** Open with the join-request list showing (from a join-request notification). */
  initialShowJoinRequests?: boolean;
}) {
  const { data: batch, isLoading, isError, error, refetch } = useGetExamBatchQuery(batchId);
  const dispatch = useAppDispatch();
  const [deleteExam] = useDeleteExamMutation();
  const [showAdd, setShowAdd] = useState(false);
  const [showStudents, setShowStudents] = useState(false);
  const [showJoinRequests, setShowJoinRequests] = useState(initialShowJoinRequests);
  const [editingExam, setEditingExam] = useState<{ id: number; title: string } | null>(null);
  const [editingRow, setEditingRow] = useState<ExamBatchExam | null>(null);
  const [contentFor, setContentFor] = useState<{ batchExamId: number; title: string } | null>(null);
  const content = useBatchContentByExam(batchId);

  if (editingExam) {
    return (
      <RoutineMcqEditor
        examId={editingExam.id}
        examTitle={editingExam.title}
        onBack={() => {
          setEditingExam(null);
          void refetch();
        }}
      />
    );
  }

  if (isLoading) return <PageLoader label="ব্যাচ লোড হচ্ছে..." />;
  if (isError || !batch) return <ErrorState message="ব্যাচ আনতে সমস্যা হচ্ছে।" error={error} />;

  const rows = [...batch.exams].sort((a, b) => a.ordering - b.ordering);

  const removeRow = async (item: ExamBatchExam) => {
    // Deleting the exam cascades its batch link + questions. deleteExam only
    // invalidates the exam list, so refetch this batch to update the routine.
    await deleteExam(item.exam).unwrap();
    void refetch();
  };

  // A finished CSV/manual import: refresh the student count and list, and show it.
  const onStudentsAdded = () => {
    void refetch();
    dispatch(examsApi.util.invalidateTags([{ type: "ExamBatches", id: `enrollments-${batchId}` }]));
    setShowStudents(true);
  };

  return (
    <div className="flex flex-col gap-5">
      <section className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-900">
        <div className="h-1.5 bg-gradient-to-r from-cyan-500 via-blue-500 to-violet-500" />
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex min-w-0 items-center gap-4">
            <button type="button" onClick={onBack} className="grid size-11 shrink-0 place-items-center rounded-2xl border border-slate-800 text-blue-50 hover:bg-white/5">
              <ArrowLeft size={18} />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-2xl font-bold text-blue-50">{batch.title}</h1>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${batch.is_published ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-800 text-slate-300"}`}>
                  {batch.is_published ? "প্রকাশিত" : "ড্রাফট"}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-400">
                {bn(batch.exam_count)} টি পরীক্ষা · {bn(batch.enrolled_count)} শিক্ষার্থী · {Number(batch.price) > 0 ? `৳${Number(batch.price).toLocaleString("bn-BD")}` : "ফ্রি"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyShareLinkButton
              url={batchShareUrl(batch.id)}
              label="শিক্ষার্থীদের জন্য ব্যাচের লিংক কপি করুন"
              isDraft={!batch.is_published}
              text="লিংক কপি"
            />
            <button type="button" onClick={() => setShowJoinRequests((s) => !s)} className="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-500/30 px-4 text-sm font-bold text-cyan-100 hover:bg-white/5">
              <UserPlus size={16} /> জয়েন রিকোয়েস্ট
            </button>
            <BulkEnrollmentImport
              target={{ kind: "exam_batch", id: batch.id, title: batch.title, isPublished: batch.is_published }}
              onCompleted={onStudentsAdded}
            />
            <EnrollmentCsvDownloadButton kind="exam_batch" id={batchId} />
            <button type="button" onClick={() => setShowStudents((s) => !s)} className="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-500/30 px-4 text-sm font-bold text-cyan-100 hover:bg-white/5">
              <Users size={16} /> শিক্ষার্থী
            </button>
            <button type="button" onClick={() => onEditBatch(batch)} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-700 px-4 text-sm font-bold text-blue-50 hover:bg-white/5">
              <Pencil size={16} /> ব্যাচ এডিট
            </button>
          </div>
        </div>
        <p className="px-6 pb-4 text-xs text-slate-500">শিক্ষার্থী CSV-তে বর্তমানে ভর্তি সবাই থাকবে। Password কলামের মান নতুন import password; বর্তমান login password নয়।</p>
      </section>

      {showJoinRequests ? <JoinRequestsPanel batchId={batchId} /> : null}
      {showStudents ? <EnrollmentPanel batchId={batchId} batchTitle={batch.title} /> : null}

      <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-blue-50">
            <CalendarClock size={20} className="text-cyan-400" />
            <h2 className="text-lg font-bold">রুটিন ও পরীক্ষা</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <RoutineCsvImport batch={batch} batchId={batchId} onImported={() => {}} />
            <button type="button" onClick={() => setShowAdd(true)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500">
              <Plus size={16} /> ম্যানুয়ালি যোগ করুন
            </button>
          </div>
        </div>

        <div className="mt-5">
          {rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-400">
              এই ব্যাচে এখনো কোনো রুটিন/পরীক্ষা যোগ করা হয়নি। CSV দিয়ে বা ম্যানুয়ালি যোগ করুন।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="text-xs text-slate-400">
                  <tr className="border-b border-slate-800">
                    <th className="px-3 py-3">#</th>
                    <th className="px-3 py-3">বিষয় ও পরীক্ষা</th>
                    <th className="px-3 py-3">সময়সূচি</th>
                    <th className="px-3 py-3">প্রশ্ন</th>
                    <th className="px-3 py-3">অবস্থা</th>
                    <th className="px-2 py-3">ভিডিও/রিসোর্স</th>
                    <th className="px-3 py-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item, index) => {
                    const deadline = formatDeadline(item);
                    const published = item.exam_status === "published";
                    const resultExam: ResultMenuExam = {
                      id: item.exam,
                      course: null,
                      title: item.exam_title,
                      total_marks: item.total_marks,
                      exam_date: item.exam_date,
                      course_title: batch.title,
                      result_status: item.result_status,
                      is_result_published: item.is_result_published,
                      result_publish_at: item.result_publish_at,
                      end_time: item.end_time,
                    };
                    return (
                      <tr key={item.id} className="border-b border-slate-800/60">
                        <td className="px-3 py-3 font-bold text-slate-500">{bn(index + 1)}</td>
                        <td className="px-3 py-3">
                          <p className="font-bold text-slate-100">{item.exam_title}</p>
                          {item.subject_label ? <p className="mt-0.5 text-xs text-cyan-300/80">{item.subject_label}</p> : null}
                        </td>
                        <td className="px-3 py-3 text-slate-300">
                          <p>{formatSchedule(item)}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {bn(item.duration_minutes)} মিনিট · সর্বোচ্চ {bn(item.max_attempts ?? 1)} বার{deadline ? ` · ডেডলাইন ${deadline}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-slate-300">
                          <p>
                            {bn(item.total_questions)}
                            {item.planned_questions ? `/${bn(item.planned_questions)}` : ""} প্রশ্ন
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            প্রতি প্রশ্ন {bn(formatMarks(item.marks_per_question))} নম্বর
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${published ? "bg-emerald-500/10 text-emerald-300" : "bg-amber-500/10 text-amber-400"}`}>
                            {published ? <CheckCircle2 size={12} /> : null}
                            {published ? "প্রকাশিত" : "ড্রাফট"}
                          </span>
                          <div className="mt-1.5"><ResultStatusBadge exam={resultExam} /></div>
                        </td>
                        <td className="px-2 py-3">
                          <ExamContentButton
                            videos={content.videosOf(item.id).length}
                            resources={content.resourcesOf(item.id).length}
                            onClick={() => setContentFor({ batchExamId: item.id, title: item.exam_title })}
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <ExamResultMenu
                              exam={resultExam}
                              publishPermission="can_manage_exam_batches"
                              onPublished={() => void refetch()}
                            />
                            <button
                              type="button"
                              onClick={() => setEditingExam({ id: item.exam, title: item.exam_title })}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs font-bold text-blue-100 hover:bg-blue-500/20"
                            >
                              <ListChecks size={14} /> MCQ যোগ / এডিট
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRow(item)}
                              title="রুটিন এডিট"
                              className="grid size-9 place-items-center rounded-lg border border-slate-700 text-blue-50 hover:bg-white/5"
                            >
                              <Pencil size={14} />
                            </button>
                            <AdminDeleteButton
                              itemName={item.exam_title}
                              itemType="রুটিন পরীক্ষা"
                              impact="রুটিন থেকে সরানোর সাথে পরীক্ষাটি এবং এর প্রশ্নগুলোও মুছে যাবে।"
                              onDelete={() => removeRow(item)}
                              title="মুছে ফেলুন"
                              className="grid size-9 place-items-center rounded-lg border border-red-600/40 bg-red-600/10 text-red-500 hover:bg-red-600/20"
                            >
                              <Trash2 size={14} />
                            </AdminDeleteButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {showAdd ? (
        <AddRoutineExamModal
          batchId={batchId}
          onClose={() => setShowAdd(false)}
          onAdded={() => setShowAdd(false)}
        />
      ) : null}

      {contentFor ? (
        <ExamContentModal batchId={batchId} exam={contentFor} onClose={() => setContentFor(null)} />
      ) : null}

      {editingRow ? (
        <EditRoutineExamModal
          batch={batch}
          item={editingRow}
          onClose={() => setEditingRow(null)}
          onSaved={() => {
            setEditingRow(null);
            void refetch();
          }}
        />
      ) : null}
    </div>
  );
}

function EnrollmentPanel({ batchId, batchTitle }: { batchId: number; batchTitle: string }) {
  const { data, isFetching, isError, error } = useGetExamBatchEnrollmentsQuery(batchId);
  const [updateStatus, { isLoading: isUpdating }] = useUpdateExamBatchEnrollmentStatusMutation();
  const [tab, setTab] = useState<"active" | "removed">("active");
  const [pending, setPending] = useState<{ item: ExamBatchEnrollment; action: ExamBatchEnrollmentAction } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rows = data ?? [];
  const active = rows.filter((item) => item.is_active);
  const activeStudents = new Set(active.map((item) => item.student));
  // A removed row whose student is back (re-added or bought again) is history,
  // not someone to bring back; rows deactivated without an admin removal
  // (e.g. a cancelled order) are not shown either.
  const removed = rows.filter(
    (item) => !item.is_active && item.removed_at && !activeStudents.has(item.student),
  );
  const shown = tab === "active" ? active : removed;

  const confirm = async () => {
    if (!pending) return;
    setActionError(null);
    try {
      await updateStatus({ batchId, enrollmentId: pending.item.id, action: pending.action }).unwrap();
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setPending(null);
    }
  };

  const name = pending?.item.student_name || "শিক্ষার্থী";
  return (
    <section className="rounded-3xl border border-slate-800 bg-slate-900 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-blue-50">
          <Users size={18} />
          <h2 className="text-lg font-bold">ক্রয়কৃত / নিবন্ধিত শিক্ষার্থী</h2>
        </div>
        <div className="flex gap-1 rounded-xl bg-slate-950/60 p-1" role="tablist">
          {(
            [
              ["active", "ভর্তি", active.length],
              ["removed", "সরানো", removed.length],
            ] as const
          ).map(([value, label, count]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={`rounded-lg px-3.5 py-2 text-sm font-bold transition ${tab === value ? "bg-cyan-600 text-white" : "text-slate-400 hover:bg-white/5"}`}
            >
              {label} ({bn(count)})
            </button>
          ))}
        </div>
      </div>
      {actionError ? (
        <p className="mb-3 rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">{actionError}</p>
      ) : null}
      {isFetching && !data ? (
        <p className="text-sm text-slate-400">শিক্ষার্থীর তালিকা লোড হচ্ছে...</p>
      ) : isError ? (
        <ErrorState message="নিবন্ধিত শিক্ষার্থীর তালিকা আনতে সমস্যা হচ্ছে।" error={error} />
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 p-5 text-center text-sm text-slate-400">
          {tab === "active" ? "এখনো কোনো শিক্ষার্থী নিবন্ধিত হয়নি।" : "এই ব্যাচ থেকে কাউকে সরানো হয়নি।"}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-slate-400">
              <tr className="border-b border-slate-800">
                <th className="px-4 py-3">শিক্ষার্থী</th>
                <th className="px-4 py-3">ইমেইল</th>
                <th className="px-4 py-3">অবস্থা</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((item) => (
                <tr key={item.id} className="border-b border-slate-800/60">
                  <td className="px-4 py-3 font-bold text-slate-100">
                    <span className="flex items-center gap-2.5">
                      <StudentAvatar
                        name={item.student_name || String(item.student)}
                        image={item.student_image}
                        className="size-8 rounded-full"
                        iconSize={14}
                      />
                      <StudentNameLink studentId={item.student} className="min-w-0 truncate">
                        {item.student_name || item.student}
                      </StudentNameLink>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">{item.student_email}</td>
                  <td className="px-4 py-3">
                    {item.is_active ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-bold text-emerald-300">
                        <CheckCircle2 size={13} /> সক্রিয়
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">
                        <span className="inline-flex rounded-full bg-red-500/10 px-2 py-1 font-bold text-red-300">সরানো</span>
                        {item.removed_at ? (
                          <span className="mt-1 block">
                            {new Date(item.removed_at).toLocaleDateString("bn-BD", { day: "numeric", month: "short", year: "numeric" })}
                            {item.removed_by_name ? ` · ${item.removed_by_name}` : ""}
                          </span>
                        ) : null}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {item.is_active ? (
                      <button
                        type="button"
                        onClick={() => setPending({ item, action: "remove" })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/10"
                      >
                        <UserMinus size={14} /> ব্যাচ থেকে সরান
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setPending({ item, action: "restore" })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <RotateCcw size={14} /> ফেরত আনুন
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmActionDialog
        open={pending !== null}
        title={pending?.action === "remove" ? "ব্যাচ থেকে সরাবেন?" : "ব্যাচে ফেরত আনবেন?"}
        message={
          pending?.action === "remove"
            ? `${name} কে “${batchTitle}” ব্যাচ থেকে সরানো হবে — ব্যাচের পরীক্ষাগুলো আর দিতে পারবে না। অর্ডার, পেমেন্ট ও রেজাল্ট মুছবে না, টাকা নিজে থেকে ফেরত যাবে না। “সরানো” ট্যাব থেকে পরে ফেরত আনা যাবে।`
            : `${name} আবার “${batchTitle}” ব্যাচের পরীক্ষা দিতে পারবে।`
        }
        confirmLabel={pending?.action === "remove" ? "ব্যাচ থেকে সরান" : "ফেরত আনুন"}
        isLoading={isUpdating}
        onClose={() => setPending(null)}
        onConfirm={confirm}
      />
    </section>
  );
}
