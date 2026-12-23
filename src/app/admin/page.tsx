import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";

type Row = {
  id: string;
  status: string;
  doctor_id: string | null;
  data: Record<string, unknown> | null;
  submitted_at: string | null;
  reviewed_at: string | null;
};

const when = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Karachi",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(iso))
    : "";

const nameOf = (r: Row) => String(r.data?.full_name ?? "(no name)");

async function Queue() {
  const { supabase } = await requireAdmin();

  const [pending, decided] = await Promise.all([
    supabase
      .from("doctor_submissions")
      .select("id, status, doctor_id, data, submitted_at, reviewed_at")
      .eq("status", "submitted")
      .order("submitted_at", { ascending: true }),
    supabase
      .from("doctor_submissions")
      .select("id, status, doctor_id, data, submitted_at, reviewed_at")
      .in("status", ["approved", "rejected"])
      .order("reviewed_at", { ascending: false })
      .limit(10),
  ]);

  const waiting = (pending.data ?? []) as Row[];
  const recent = (decided.data ?? []) as Row[];

  return (
    <>
      <h1 className="text-2xl font-bold">Review queue</h1>

      <h2 className="mt-6 text-lg font-semibold">Waiting for review ({waiting.length})</h2>
      {pending.error && <p className="mt-2 text-sm text-red-500">{pending.error.message}</p>}
      {waiting.length === 0 && (
        <p className="mt-2 text-sm text-gray-400">Nothing is waiting.</p>
      )}
      <ul className="mt-3 space-y-3">
        {waiting.map((r) => (
          <li key={r.id}>
            <Link
              href={`/admin/submissions/${r.id}`}
              className="block rounded-lg border border-gray-700 p-4 hover:border-white"
            >
              <p className="font-semibold">{nameOf(r)}</p>
              <p className="text-sm text-gray-400">
                {r.doctor_id ? "Edit of a live profile" : "New profile"} · submitted{" "}
                {when(r.submitted_at)}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-lg font-semibold">Recently decided</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {recent.map((r) => (
          <li key={r.id} className="flex justify-between border-b border-gray-800 py-2">
            <span>{nameOf(r)}</span>
            <span className={r.status === "approved" ? "text-green-500" : "text-red-500"}>
              {r.status} · {when(r.reviewed_at)}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/account" className="mb-4 inline-block text-sm text-gray-400 underline">
        Back to account
      </Link>
      <Suspense fallback={<p>Loading...</p>}>
        <Queue />
      </Suspense>
    </main>
  );
}