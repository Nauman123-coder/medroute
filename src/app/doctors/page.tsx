import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  fee_pkr: number;
  days: string[];
  start_time: string;
  end_time: string;
  doctors: {
    full_name: string;
    qualifications: string | null;
    years_experience: number | null;
    specialties: { name: string };
  };
  hospitals: { name: string; area: string; address: string | null };
};

async function DoctorList() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_locations")
    .select(
      "id, fee_pkr, days, start_time, end_time, doctors(full_name, qualifications, years_experience, specialties(name)), hospitals(name, area, address)"
    )
    .order("fee_pkr");

  if (error) {
    return <p className="text-red-500">Error loading doctors: {error.message}</p>;
  }

  const rows = (data ?? []) as unknown as Row[];

  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.id} className="rounded-lg border border-gray-700 p-4">
          <h2 className="text-lg font-semibold">{r.doctors.full_name}</h2>
          <p className="text-sm text-gray-400">
            {r.doctors.specialties.name} · {r.doctors.qualifications} ·{" "}
            {r.doctors.years_experience} yrs
          </p>
          <p className="mt-2">
            {r.hospitals.name}, {r.hospitals.area}
          </p>
          <p className="text-sm">
            {r.days.join(", ")} · {r.start_time.slice(0, 5)} to{" "}
            {r.end_time.slice(0, 5)}
          </p>
          <p className="mt-1 font-medium">Fee: PKR {r.fee_pkr}</p>
        </li>
      ))}
    </ul>
  );
}

export default function DoctorsPage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-2xl font-bold">Doctors in Islamabad</h1>
      <Suspense fallback={<p>Loading doctors...</p>}>
        <DoctorList />
      </Suspense>
    </main>
  );
}