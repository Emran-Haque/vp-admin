"use client";

import Link from "next/link";
import { useState } from "react";
import { useGetUnitsQuery } from "@/redux/api/unitsApi";
import type { BasicInfo } from "./types";

export default function UnitOptionalField({ value, onChange }: { value: BasicInfo; onChange: (value: BasicInfo) => void }) {
  const { data: units = [], isLoading } = useGetUnitsQuery();
  const [subject, setSubject] = useState("");
  const selected = new Set(value.unitIds);
  return <section className="space-y-5 rounded-3xl border border-slate-800 bg-slate-900 p-7 text-blue-50">
    <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">ভর্তি ইউনিট ও Optional</h2><p className="text-sm text-slate-400">কোর্সটি কোন ইউনিটের জন্য, তা বেছে নিন। একাধিক ইউনিটও দেওয়া যাবে।</p></div><Link href="/units" className="text-sm text-blue-300">ইউনিট যোগ বা এডিট করুন</Link></div>
    <div className="flex flex-wrap gap-3">{isLoading ? <span>ইউনিট লোড হচ্ছে...</span> : units.filter((unit) => unit.is_active || selected.has(unit.id)).map((unit) => <label key={unit.id} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm">
      <input type="checkbox" checked={selected.has(unit.id)} onChange={(e) => onChange({ ...value, unitIds: e.target.checked ? [...value.unitIds, unit.id] : value.unitIds.filter((id) => id !== unit.id) })} />{unit.name}
    </label>)}</div>
    <label className="flex items-center gap-3 border-t border-slate-800 pt-5"><input type="checkbox" checked={value.optionalEnabled} onChange={(e) => onChange({ ...value, optionalEnabled: e.target.checked })} />এই কোর্সে Optional বিষয় আছে</label>
    {value.optionalEnabled && <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Common অংশের নম্বর<input type="number" min="0.01" step="0.01" value={value.optionalCommonMarks} onChange={(e) => onChange({ ...value, optionalCommonMarks: e.target.value })} className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label>
      <label className="text-sm">প্রতিটি Optional বিষয়ের নম্বর<input type="number" min="0.01" step="0.01" value={value.optionalChoiceMarks} onChange={(e) => onChange({ ...value, optionalChoiceMarks: e.target.value })} className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label></div>
      <div className="flex gap-2"><input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="যেমন GK, Economics, Math" className="min-w-0 flex-1 rounded-lg bg-slate-800 p-3" /><button type="button" onClick={() => { const name = subject.trim(); if (name && !value.optionalSubjects.some((item) => item.toLowerCase() === name.toLowerCase())) onChange({ ...value, optionalSubjects: [...value.optionalSubjects, name] }); setSubject(""); }} className="rounded-lg bg-blue-600 px-4">বিষয় যোগ করুন</button></div>
      <div className="flex flex-wrap gap-2">{value.optionalSubjects.map((name) => <span key={name} className="rounded-full bg-blue-500/15 px-3 py-1 text-sm">{name}<button type="button" className="ml-2 text-red-300" onClick={() => onChange({ ...value, optionalSubjects: value.optionalSubjects.filter((item) => item !== name) })}>×</button></span>)}</div>
      <p className="text-xs text-slate-400">নতুন MCQ পরীক্ষা তৈরির সময় এই সেটিং নিজে থেকেই বসে যাবে। আগের পরীক্ষাগুলো বদলাবে না।</p>
    </div>}
  </section>;
}
