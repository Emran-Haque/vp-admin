"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { currentAdminPath } from "@/lib/admin-routes";

/**
 * Served for any address the panel has no page for. An old-style address
 * (`/mcq/25/edit`, from a bookmark or an old notification) is sent on to
 * the page that replaced it; anything else really is missing.
 */
export default function NotFound() {
  const router = useRouter();
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    const here = `${window.location.pathname}${window.location.search}`;
    const next = currentAdminPath(here);
    if (next !== here) {
      router.replace(next);
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMissing(true);
    }
  }, [router]);

  return (
    <div className="grid min-h-screen place-items-center bg-zinc-900 p-6 text-center text-zinc-200">
      {missing ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-lg font-bold">এই পেজটি পাওয়া যায়নি।</p>
          <Link href="/home" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white">
            হোমে ফিরে যান
          </Link>
        </div>
      ) : (
        <p className="text-sm text-zinc-400">পেজ খোলা হচ্ছে...</p>
      )}
    </div>
  );
}
