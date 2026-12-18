import { Suspense } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { connection } from "next/server";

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
  hospitals: { name: string; area: string };
};

type Params = { specialty?: string; area?: string; maxFee?: string; sort?: string };

async function DoctorsContent({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  await connection();
  const { specialty, area, maxFee, sort } = await searchParams;
  const supabase = await createClient();

  const [{ data: specs }, { data: hosp }] = await Promise.all([
    supabase.from("specialties").select("name, slug").order("name"),
    supabase.from("hospitals").select("area"),
  ]);
  const areas = [...new Set((hosp ?? []).map((h) => h.area as string))].sort();

  let query = supabase
    .from("practice_locations")
    .select(
      "id, fee_pkr, days, start_time, end_time, doctors!inner(full_name, qualifications, years_experience, specialties!inner(name, slug)), hospitals!inner(name, area)"
    )
    .order("fee_pkr", { ascending: sort !== "fee_desc" });

  if (specialty) query = query.eq("doctors.specialties.slug", specialty);
  if (area) query = query.eq("hospitals.area", area);
  if (maxFee && !Number.isNaN(Number(maxFee))) {
    query = query.lte("fee_pkr", Number(maxFee));
  }

  const { data, error } = await query;
  const rows = (data ?? []) as unknown as Row[];

  if (sort === "experience") {
    rows.sort(
      (a, b) =>
        (b.doctors.years_experience ?? 0) - (a.doctors.years_experience ?? 0)
    );
  }

  const field = "rounded border border-gray-700 bg-black p-2 text-sm";

  return (
    <>
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        <select name="specialty" defaultValue={specialty ?? ""} className={field}>
          <option value="">All specialties</option>
          {(specs ?? []).map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.name}
            </option>
          ))}
        </select>

        <select name="area" defaultValue={area ?? ""} className={field}>
          <option value="">All areas</option>
          {areas.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <input
          type="number"
          name="maxFee"
          min={0}
          step={500}
          placeholder="Max fee (PKR)"
          defaultValue={maxFee ?? ""}
          className={field}
        />

        <button
          type="submit"
          className="rounded bg-white px-4 py-2 text-sm font-medium text-black"
        >
          Apply
        </button>

          <select name="sort" defaultValue={sort ?? "fee_asc"} className={field}>
            <option value="fee_asc">Fee: low to high</option>
            <option value="fee_desc">Fee: high to low</option>
            <option value="experience">Most experienced</option>
          </select>
        <Link href="/doctors" className="py-2 text-sm text-gray-400 underline">
          Reset
        </Link>
      </form>

      {error && <p className="text-red-500">Error: {error.message}</p>}
      <p className="mb-4 text-sm text-gray-400">{rows.length} results</p>

      <ul className="space-y-4">
        {rows.map((r) => (
          <li key={r.id} className="rounded-lg border border-gray-700 p-4">
            <h2 className="text-lg font-semibold">
              <Link href={`/doctors/${r.id}`} className="hover:underline">
                {r.doctors.full_name}
              </Link>
            </h2>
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
    </>
  );
}

export default function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-2 text-2xl font-bold">Doctors in Islamabad</h1>
        <p className="mb-6 text-sm text-gray-500">
          Test version with sample listings. Fees and timings can change, so
          always confirm with the hospital before visiting.
        </p>
      <Suspense fallback={<p>Loading doctors...</p>}>
        <DoctorsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}