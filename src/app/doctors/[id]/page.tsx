import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { connection } from "next/server";

type Detail = {
  id: string;
  fee_pkr: number;
  days: string[];
  start_time: string;
  end_time: string;
  doctors: {
    full_name: string;
    qualifications: string | null;
    years_experience: number | null;
    bio: string | null;
    is_sample: boolean;
    specialties: { name: string };
  };
  hospitals: {
    name: string;
    area: string;
    address: string | null;
    phone: string | null;
    latitude: number | null;
    longitude: number | null;
  };
};

async function DetailContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("practice_locations")
    .select(
      "id, fee_pkr, days, start_time, end_time, doctors!inner(full_name, qualifications, years_experience, bio, is_sample, specialties!inner(name)), hospitals!inner(name, area, address, phone, latitude, longitude)"
    )
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();

  const d = data as unknown as Detail;
  const { doctors: doc, hospitals: hos } = d;
  const mapUrl =
    hos.latitude != null && hos.longitude != null
      ? `https://www.google.com/maps/search/?api=1&query=${hos.latitude},${hos.longitude}`
      : null;

  return (
    <>
      {doc.is_sample && (
        <p className="mb-4 rounded border border-yellow-700 p-3 text-sm text-yellow-500">
          Sample data for testing. This is not a real doctor.
        </p>
      )}

      <h1 className="text-2xl font-bold">{doc.full_name}</h1>
      <p className="mt-1 text-gray-400">
        {doc.specialties.name} · {doc.qualifications} · {doc.years_experience} yrs
      </p>
      {doc.bio && <p className="mt-4">{doc.bio}</p>}

      <section className="mt-6 rounded-lg border border-gray-700 p-4">
        <h2 className="font-semibold">{hos.name}</h2>
        <p className="text-sm text-gray-400">
          {hos.address ?? hos.area}
        </p>
        {hos.phone && <p className="text-sm">Phone: {hos.phone}</p>}
        {mapUrl && (
          <a
            href={mapUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-block text-sm underline"
          >
            Open in Google Maps
          </a>
        )}
        <p className="mt-3 text-sm">
          {d.days.join(", ")} · {d.start_time.slice(0, 5)} to{" "}
          {d.end_time.slice(0, 5)}
        </p>
        <p className="mt-1 font-medium">Fee: PKR {d.fee_pkr}</p>
      </section>

        <Link
            href={`/book/${d.id}`}
            className="mt-6 inline-block rounded bg-white px-4 py-2 text-sm font-medium text-black"
          >
            Request appointment
        </Link>
    </>
  );
}

export default function DoctorDetailPage({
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
        <DetailContent params={params} />
      </Suspense>
    </main>
  );
}