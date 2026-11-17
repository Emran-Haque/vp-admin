"use client";

import Link from "next/link";
import { AlertTriangle, ArrowUpRight, MessageSquare, RefreshCw } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { useGetSmsBalanceQuery, useLazyGetSmsBalanceQuery } from "@/redux/api/guardianSmsApi";

/** Below this many taka the card turns amber and asks for a recharge. */
const LOW_BALANCE = 100;

function formatTaka(value: number) {
  return value.toLocaleString("bn-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("bn-BD", { hour: "numeric", minute: "2-digit" });
}

function SmsBalanceCard() {
  const query = useGetSmsBalanceQuery();
  const [refresh, refreshed] = useLazyGetSmsBalanceQuery();

  const data = refreshed.data ?? query.data;
  const loading = query.isLoading;
  const busy = query.isFetching || refreshed.isFetching;
  const failed = query.isError || (data ? data.balance === null : false);
  const balance = data?.balance ?? null;
  const low = balance !== null && balance < LOW_BALANCE;

  return (
    <section className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900 shadow-[0px_8px_32px_-8px_rgba(0,0,0,0.32)]">
      <div className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span
          className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${
            low ? "bg-amber-500/10 text-amber-300" : "bg-emerald-500/10 text-emerald-300"
          }`}
        >
          <MessageSquare size={15} />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold text-blue-50">SMS ব্যালেন্স</h2>
          <p className="text-[11px] text-slate-500">
            {loading
              ? "ব্যালেন্স দেখা হচ্ছে..."
              : failed
                ? "SMS সার্ভার থেকে ব্যালেন্স আনা যায়নি।"
                : `BulkSMSBD${data?.checked_at ? ` · সর্বশেষ যাচাই ${formatTime(data.checked_at)}` : ""}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {balance !== null && (
            <p className={`text-lg font-bold tabular-nums ${low ? "text-amber-300" : "text-emerald-300"}`}>
              ৳{formatTaka(balance)}
            </p>
          )}
          <button
            type="button"
            onClick={() => refresh({ refresh: true })}
            disabled={busy}
            aria-label="ব্যালেন্স আবার দেখুন"
            title="ব্যালেন্স আবার দেখুন"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-400 hover:text-white disabled:opacity-50"
          >
            <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
          </button>
          <Link
            href="/guardian-sms"
            aria-label="অভিভাবক SMS খুলুন"
            title="অভিভাবক SMS খুলুন"
            className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-400 hover:text-white"
          >
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </div>

      {low && (
        <p className="flex items-center gap-2 border-t border-slate-800 bg-amber-500/5 px-4 py-2 text-[11px] text-amber-300">
          <AlertTriangle size={13} className="shrink-0" />
          ব্যালেন্স কম — OTP ও অভিভাবক SMS বন্ধ হওয়ার আগে BulkSMSBD-তে রিচার্জ করুন।
        </p>
      )}
    </section>
  );
}

/** Shown only to staff who may send SMS (admins, or moderators with the SMS permission). */
export default function SmsBalance() {
  const { hasPermission, loading } = usePermissions();
  if (loading || !hasPermission("can_send_guardian_sms")) return null;
  return <SmsBalanceCard />;
}
