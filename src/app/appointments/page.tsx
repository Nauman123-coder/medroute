import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import CancelButton from "./cancel-button";

type Row = {
  id: string;
  starts_at: string;
  status: "requested" | "confirmed" | "rejected" | "cancelled";
  practice_locations: {
    fee_pkr: number;
    doctors: { full_name: string };
    hospitals: { name: string; area: string };
  };
};

const STATUS_TEXT: Record<Row["status"], string> = {
  requested: "Waiting for the clinic to confirm",
  confirmed: "Confirmed",
  rejected: "Not accepted by the clinic",
  cancelled: "Cancelled",
};

const formatTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));

async function AppointmentsContent() {
  await connection();
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=%2Fappointments");

  const { data, error } = await supabase
    .from("appointments")
    .select(
      "id, starts_at, status, practice_locations(fee_pkr, doctors(full_name), hospitals(name, area))"
    )
    .eq("patient_id", auth.claims.sub) // RLS enforces this anyway; the filter is defense in depth
    .order("starts_at", { ascending: true });

  if (error) return <p className="text-red-500">Error: {error.message}</p>;
  const rows = (data ?? []) as unknown as Row[];
  const now = Date.now();

  return (
    <>
      <h1 className="text-2xl font-bold">My appointments</h1>
      {rows.length === 0 && (
        <p className="mt-4 text-sm text-gray-400">
          You have no appointments yet.{" "}
          <Link href="/triage" className="underline">
            Find a doctor
          </Link>
        </p>
      )}
      <ul className="mt-6 space-y-4">
        {rows.map((r) => {
          const active = r.status === "requested" || r.status === "confirmed";
          const upcoming = new Date(r.starts_at).getTime() > now;
          return (
            <li key={r.id} className="rounded-lg border border-gray-700 p-4">
              <p className="font-semibold">{r.practice_locations.doctors.full_name}</p>
              <p className="text-sm">
                {r.practice_locations.hospitals.name},{" "}
                {r.practice_locations.hospitals.area}
              </p>
              <p className="mt-1 text-sm">{formatTime(r.starts_at)} (Pakistan time)</p>
              <p className="text-sm">Fee: PKR {r.practice_locations.fee_pkr}</p>
              <p className="mt-2 text-sm text-gray-400">{STATUS_TEXT[r.status]}</p>
              {active && upcoming && (
                <div className="mt-3">
                  <CancelButton id={r.id} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export default function AppointmentsPage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/account" className="mb-4 inline-block text-sm text-gray-400 underline">
        Back to account
      </Link>
      <Suspense fallback={<p>Loading...</p>}>
        <AppointmentsContent />
      </Suspense>
    </main>
  );
}