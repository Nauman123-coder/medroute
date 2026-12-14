import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildSlotDays } from "@/lib/slots";
import BookingForm from "./booking-form";

type Loc = {
  id: string;
  fee_pkr: number;
  days: string[];
  start_time: string;
  end_time: string;
  doctors: { full_name: string; specialties: { name: string } };
  hospitals: { name: string; area: string };
};

async function BookContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) {
    redirect(`/login?next=${encodeURIComponent(`/book/${id}`)}`);
  }

  const { data, error } = await supabase
    .from("practice_locations")
    .select(
      "id, fee_pkr, days, start_time, end_time, doctors!inner(full_name, specialties!inner(name)), hospitals!inner(name, area)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) return <p className="text-red-500">Error: {error.message}</p>;
  if (!data) notFound();
  const loc = data as unknown as Loc;

  const now = new Date();
  const until = new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000);
  const { data: takenRows } = await supabase.rpc("taken_slots", {
    p_location: id,
    p_from: now.toISOString(),
    p_to: until.toISOString(),
  });
  const taken = ((takenRows ?? []) as { starts_at: string }[]).map(
    (r) => r.starts_at
  );

  const days = buildSlotDays({
    days: loc.days,
    startTime: loc.start_time,
    endTime: loc.end_time,
    taken,
    now,
  });

  return (
    <>
      <h1 className="text-2xl font-bold">Request an appointment</h1>
      <section className="mt-4 rounded-lg border border-gray-700 p-4 text-sm">
        <p className="font-semibold">{loc.doctors.full_name}</p>
        <p className="text-gray-400">{loc.doctors.specialties.name}</p>
        <p className="mt-2">
          {loc.hospitals.name}, {loc.hospitals.area}
        </p>
        <p className="mt-1">Fee: PKR {loc.fee_pkr}</p>
      </section>

      <BookingForm locationId={loc.id} days={days} />

      <p className="mt-6 text-xs text-gray-500">
        This sends a request. The clinic confirms it, and you will see the status
        under My appointments. Times are Pakistan time. Test version with sample
        data.
      </p>
    </>
  );
}

export default function BookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/doctors" className="mb-4 inline-block text-sm text-gray-400 underline">
        Back to doctors
      </Link>
      <Suspense fallback={<p>Loading...</p>}>
        <BookContent params={params} />
      </Suspense>
    </main>
  );
}