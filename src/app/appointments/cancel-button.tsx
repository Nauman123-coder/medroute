"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function CancelButton({ id }: { id: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function cancel() {
    setBusy(true);
    setError("");
    const { data, error } = await createClient()
      .from("appointments")
      .update({ status: "cancelled" })
      .eq("id", id)
      .select("id");
    setBusy(false);

    // A policy that blocks an update returns no error, only zero rows.
    if (error || !data || data.length === 0) {
      setError("Could not cancel. Please refresh and try again.");
      setConfirming(false);
      return;
    }
    router.refresh();
  }

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        className="rounded border border-gray-600 px-3 py-1 text-xs"
      >
        Cancel
      </button>
    );
  }

  return (
    <span className="flex items-center gap-2 text-xs">
      <span>Cancel this appointment?</span>
      <button
        onClick={cancel}
        disabled={busy}
        className="rounded bg-red-600 px-3 py-1 text-white disabled:opacity-50"
      >
        {busy ? "..." : "Yes, cancel"}
      </button>
      <button onClick={() => setConfirming(false)} className="underline">
        Keep it
      </button>
      {error && <span className="text-red-500">{error}</span>}
    </span>
  );
}