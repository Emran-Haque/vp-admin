"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useDownloadCourseEnrollmentCsvMutation, useDownloadCourseEnrollmentXlsxMutation } from "@/redux/api/coursesApi";
import { useDownloadExamBatchEnrollmentCsvMutation, useDownloadExamBatchEnrollmentXlsxMutation } from "@/redux/api/examsApi";
import { extractErrorMessage } from "@/lib/api-error";

export default function EnrollmentCsvDownloadButton({ kind, id }: { kind: "course" | "exam_batch"; id: number }) {
  const [downloadCourse, courseState] = useDownloadCourseEnrollmentCsvMutation();
  const [downloadBatch, batchState] = useDownloadExamBatchEnrollmentCsvMutation();
  const [downloadCourseXlsx, courseXlsxState] = useDownloadCourseEnrollmentXlsxMutation();
  const [downloadBatchXlsx, batchXlsxState] = useDownloadExamBatchEnrollmentXlsxMutation();
  const [error, setError] = useState("");
  const loading = courseState.isLoading || batchState.isLoading || courseXlsxState.isLoading || batchXlsxState.isLoading;

  const download = async (fileType: "csv" | "xlsx") => {
    setError("");
    try {
      let blob: Blob;
      if (fileType === "xlsx") {
        const workbook = kind === "course" ? await downloadCourseXlsx(id).unwrap() : await downloadBatchXlsx(id).unwrap();
        blob = new Blob([workbook], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      } else {
        const csv = kind === "course" ? await downloadCourse(id).unwrap() : await downloadBatch(id).unwrap();
        // fetch().text() can strip the response's UTF-8 BOM. Keep one for
        // applications that use it to detect Bengali text in the CSV.
        blob = new Blob([csv.startsWith("\ufeff") ? csv : `\ufeff${csv}`], { type: "text/csv;charset=utf-8" });
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${kind === "course" ? "course" : "exam-batch"}-${id}-students.${fileType}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch (cause) {
      setError(extractErrorMessage(cause) || "শিক্ষার্থী তালিকা ডাউনলোড করা যায়নি।");
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={loading} onClick={() => download("xlsx")} title="বাংলা নামসহ Excel-এ শিক্ষার্থী তালিকা দেখুন।" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-cyan-500/30 px-4 text-sm font-bold text-cyan-100 hover:bg-white/5 disabled:opacity-60">
          <Download size={16} /> {loading ? "ডাউনলোড হচ্ছে..." : "শিক্ষার্থী Excel"}
        </button>
        <button type="button" disabled={loading} onClick={() => download("csv")} title="CSV আবার import করা যায়। password কলামে নতুন import password থাকে; বর্তমান login password নয়।" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-cyan-500/30 px-4 text-sm font-bold text-cyan-100 hover:bg-white/5 disabled:opacity-60">
          <Download size={16} /> শিক্ষার্থী CSV
        </button>
      </div>
      {error && <span role="alert" className="max-w-[230px] text-xs text-red-300">{error}</span>}
    </div>
  );
}
