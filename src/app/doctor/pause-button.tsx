"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function PauseButton({ paused }: { paused: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    await createClient().rpc("set_my_listing_paused", { p_paused: !paused });
    setBusy(false);
    router.refresh();
  }

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className="rounded border border-gray-600 px-4 py-2 text-sm disabled:opacity-50"
    >
      {busy ? "..." : paused ? "Resume listing" : "Pause listing"}
    </button>
  );
}