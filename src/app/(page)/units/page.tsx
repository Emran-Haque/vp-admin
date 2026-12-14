"use client";

import { useState } from "react";
import { useCreateUnitMutation, useGetUnitsQuery, useUpdateUnitMutation, type Unit } from "@/redux/api/unitsApi";
import { extractErrorMessage } from "@/lib/api-error";

const empty = { code: "", name: "", ordering: 0, is_active: true };

export default function UnitsPage() {
  const { data: units = [], isLoading } = useGetUnitsQuery();
  const [createUnit] = useCreateUnitMutation();
  const [updateUnit] = useUpdateUnitMutation();
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const edit = (unit: Unit) => {
    setEditing(unit.id);
    setForm({ code: unit.code, name: unit.name, ordering: unit.ordering, is_active: unit.is_active });
    setError("");
  };
  const save = async () => {
    if (!form.code.trim() || !form.name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const data = { ...form, code: form.code.trim().toLowerCase(), name: form.name.trim() };
      if (editing) await updateUnit({ id: editing, data }).unwrap();
      else await createUnit(data).unwrap();
      setEditing(null);
      setForm(empty);
    } catch (cause) {
      setError(extractErrorMessage(cause));
    } finally {
      setBusy(false);
    }
  };

  return <div className="space-y-6 text-blue-50">
    <header><h1 className="text-2xl font-bold">ভর্তি ইউনিট</h1>
      <p className="mt-1 text-sm text-slate-400">এখানে ইউনিট যোগ করলে কোর্স ও পরীক্ষা ব্যাচে তা বেছে নিতে পারবেন। আগের কোর্সগুলোতে ইউনিট নিজে বেছে দিতে হবে।</p>
    </header>
    <section className="grid gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-5 sm:grid-cols-[1fr_2fr_100px_auto]">
      <label className="text-sm">কোড<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="d" className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label>
      <label className="text-sm">ইউনিটের নাম<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="D Unit" className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label>
      <label className="text-sm">ক্রম<input type="number" min="0" value={form.ordering} onChange={(e) => setForm({ ...form, ordering: Number(e.target.value) })} className="mt-1 w-full rounded-lg bg-slate-800 p-3" /></label>
      <div className="flex items-end gap-2"><button type="button" onClick={save} disabled={busy || !form.code.trim() || !form.name.trim()} className="rounded-lg bg-blue-600 px-5 py-3 font-semibold disabled:opacity-50">{editing ? "সেভ করুন" : "ইউনিট যোগ করুন"}</button>
        {editing && <button type="button" onClick={() => { setEditing(null); setForm(empty); }} className="rounded-lg bg-slate-700 px-3 py-3">বাতিল</button>}</div>
    </section>
    {error && <p className="text-sm text-red-400">{error}</p>}
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      {isLoading ? <p>লোড হচ্ছে...</p> : units.length === 0 ? <p className="text-slate-400">এখনো কোনো ইউনিট যোগ করা হয়নি।</p> :
        <div className="divide-y divide-slate-800">{units.map((unit) => <div key={unit.id} className="flex items-center justify-between gap-4 py-3">
          <div><strong>{unit.name}</strong><span className="ml-2 text-xs text-slate-400">{unit.code}</span>{!unit.is_active && <span className="ml-2 text-xs text-amber-300">নিষ্ক্রিয়</span>}</div>
          <div className="flex gap-3"><button type="button" onClick={() => edit(unit)} className="text-sm text-blue-300">এডিট</button><button type="button" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await updateUnit({ id: unit.id, data: { is_active: !unit.is_active } }).unwrap(); } catch (cause) { setError(extractErrorMessage(cause)); } finally { setBusy(false); } }} className="text-sm text-slate-300">{unit.is_active ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}</button></div>
        </div>)}</div>}
    </section>
  </div>;
}
