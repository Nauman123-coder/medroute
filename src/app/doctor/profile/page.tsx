import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  emptyForm,
  fromLive,
  fromPayload,
  type LiveDoctor,
  type LiveLocation,
  type ProfileForm,
} from "@/lib/doctor-profile";
import ProfileFormView from "./profile-form";

async function Loader() {
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=%2Fdoctor%2Fprofile");
  const uid = auth.claims.sub;

  const { data: sub } = await supabase
    .from("doctor_submissions")
    .select("id, status, data, review_note")
    .eq("owner_id", uid)
    .in("status", ["draft", "submitted", "rejected"])
    .maybeSingle();

  if (sub?.status === "submitted") redirect("/doctor");

  const { data: doc } = await supabase
    .from("doctors")
    .select(
      "id, full_name, pmdc_number, qualifications, practising_since, languages, gender, conditions_treated, bio, specialties(slug)"
    )
    .eq("owner_id", uid)
    .maybeSingle();

  let initial: ProfileForm;
  if (sub) {
    initial = fromPayload(sub.data);
  } else if (doc) {
    const { data: locs } = await supabase
      .from("practice_locations")
      .select("id, hospital_id, fee_pkr, days, start_time, end_time")
      .eq("doctor_id", doc.id)
      .eq("active", true);
    initial = fromLive(
      doc as unknown as LiveDoctor,
      (locs ?? []) as unknown as LiveLocation[]
    );
  } else {
    initial = emptyForm();
  }

  const [{ data: specs }, { data: hosp }] = await Promise.all([
    supabase.from("specialties").select("slug, name").order("name"),
    supabase.from("hospitals").select("id, name, area").eq("is_sample", false).order("name"),
  ]);

  return (
    <ProfileFormView
      initial={initial}
      specialties={(specs ?? []).map((s) => ({ value: s.slug, label: s.name }))}
      hospitals={(hosp ?? []).map((h) => ({ value: h.id, label: `${h.name} (${h.area})` }))}
      userId={uid}
      needsCertificate={!doc}
      reviewNote={sub?.status === "rejected" ? sub.review_note : null}
    />
  );
}

export default function DoctorProfilePage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/doctor" className="mb-4 inline-block text-sm text-gray-400 underline">
        Back to doctor area
      </Link>
      <h1 className="text-2xl font-bold">Your profile</h1>
      <Suspense fallback={<p className="mt-4">Loading...</p>}>
        <Loader />
      </Suspense>
    </main>
  );
}