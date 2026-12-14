"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useGetAccessTargetOptionsQuery, type AccessTarget } from "@/redux/api/coursesApi";
import type { BasicInfo } from "./types";

export default function IncludedAccessField({ value, onChange, courseId }: {
  value: BasicInfo;
  onChange: (value: BasicInfo) => void;
  courseId?: number;
}) {
  const [type, setType] = useState<AccessTarget["type"]>("exam_batch");
  const [search, setSearch] = useState("");
  const [choice, setChoice] = useState("");
  const active = value.accessGrantsEnabled && !value.isFree;
  const courses = useGetAccessTargetOptionsQuery("course", { skip: !active });
  const batches = useGetAccessTargetOptionsQuery("exam_batch", { skip: !active });
  const options = type === "course" ? courses.data ?? [] : batches.data ?? [];
  const selected = new Set(value.accessTargets.map((target) => `${target.type}:${target.id}`));
  const visible = options.filter((option) =>
    option.id !== (type === "course" ? courseId : undefined) &&
    !selected.has(`${type}:${option.id}`) &&
    option.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  );
  const titleFor = (target: AccessTarget) =>
    (target.type === "course" ? courses.data : batches.data)?.find((item) => item.id === target.id)?.title ?? `#${target.id}`;

  return (
    <section className="rounded-3xl border border-slate-800 bg-slate-900 p-7">
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={active} disabled={value.isFree}
          onChange={(event) => onChange({ ...value, accessGrantsEnabled: event.target.checked })}
          className="mt-1 size-4 accent-blue-500" />
        <span>
          <span className="block text-lg font-bold text-blue-50">এই কোর্সের শিক্ষার্থীদের অতিরিক্ত অ্যাক্সেস দিন</span>
          <span className="mt-1 block text-sm text-slate-400">এই পেইড কোর্সে যাদের সক্রিয় অ্যাক্সেস আছে, তারা নিচের নির্বাচিত কোর্স ও পরীক্ষা ব্যাচেও প্রবেশ করতে পারবে।</span>
        </span>
      </label>
      {value.isFree && <p className="mt-3 text-sm text-amber-300">শুধু পেইড কোর্স থেকে অতিরিক্ত অ্যাক্সেস দেওয়া যায়।</p>}
      {active && (
        <div className="mt-5 space-y-4 border-t border-slate-800 pt-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-300">ধরন
              <select value={type} onChange={(event) => { setType(event.target.value as AccessTarget["type"]); setChoice(""); setSearch(""); }}
                className="mt-1 block w-full rounded-xl border border-slate-700 bg-gray-800 px-4 py-3 text-blue-50">
                <option value="exam_batch">পরীক্ষা ব্যাচ</option><option value="course">কোর্স</option>
              </select>
            </label>
            <label className="text-sm text-slate-300">শিরোনাম খুঁজুন
              <input value={search} onChange={(event) => { setSearch(event.target.value); setChoice(""); }}
                placeholder="শিরোনাম লিখুন" className="mt-1 block w-full rounded-xl border border-slate-700 bg-gray-800 px-4 py-3 text-blue-50" />
            </label>
          </div>
          <div className="flex gap-3">
            <select value={choice} onChange={(event) => setChoice(event.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-gray-800 px-4 py-3 text-blue-50">
              <option value="">{courses.isLoading || batches.isLoading ? "লোড হচ্ছে..." : "শিরোনাম নির্বাচন করুন"}</option>
              {visible.map((option) => <option key={option.id} value={option.id}>{option.title}{option.is_published ? "" : " (অপ্রকাশিত)"}</option>)}
            </select>
            <button type="button" disabled={!choice || value.accessTargets.length >= 100}
              onClick={() => { onChange({ ...value, accessTargets: [...value.accessTargets, { type, id: Number(choice) }] }); setChoice(""); }}
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50">যোগ করুন</button>
          </div>
          {(courses.isError || batches.isError) && <p className="text-sm text-red-400">শিরোনাম লোড করা যায়নি। আবার চেষ্টা করুন।</p>}
          <div className="flex flex-wrap gap-2">
            {value.accessTargets.map((target) => <span key={`${target.type}:${target.id}`} className="inline-flex items-center gap-2 rounded-full border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-sm text-blue-100">
              {target.type === "exam_batch" ? "পরীক্ষা ব্যাচ" : "কোর্স"}: {titleFor(target)}
              <button type="button" aria-label={`${titleFor(target)} সরান`} onClick={() => onChange({ ...value, accessTargets: value.accessTargets.filter((item) => item.type !== target.type || item.id !== target.id) })}><X size={15} /></button>
            </span>)}
          </div>
          {value.accessTargets.length === 0 && <p className="text-sm text-amber-300">অন্তত একটি কোর্স বা পরীক্ষা ব্যাচ নির্বাচন করুন।</p>}
        </div>
      )}
    </section>
  );
}
