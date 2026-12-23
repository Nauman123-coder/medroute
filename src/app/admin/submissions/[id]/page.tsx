import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import {
  fromLive,
  fromPayload,
  type LiveDoctor,
  type LiveLocation,
  type ProfileForm,
} from "@/lib/doctor-profile";
import ReviewPanel from "./review-panel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const norm = (f: ProfileForm) => ({
  "Name": f.fullName.trim(),
  "Registration number": f.pmdc.trim(),
  "Specialty": f.specialty,
  "Qualifications": f.qualifications.trim(),
  "Practising since": f.since,
  "Languages": [...f.languages].sort(),
  "Gender": f.gender,
  "Conditions treated": f.conditions.split(",").map((s) => s.trim()).filter(Boolean).sort(),
  "Bio": f.bio.trim(),
  "Places, fees, or hours": f.locations
    .map((l) =>
      JSON.stringify({
        id: l.id,
        h: l.hospitalId,
        f: l.hospitalId ? null : l.facility,
        fee: l.fee,
        days: [...l.days].sort(),
        s: l.start,
        e: l.end,
      })
    )
    .sort(),
});

function changedFields(live: ProfileForm, proposed: ProfileForm): string[] {
  const a = norm(live);
  const b = norm(proposed);
  return (Object.keys(a) as (keyof typeof a)[]).filter(
    (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-3 border-b border-gray-800 py-2 text-sm">
      <span className="w-40 shrink-0 text-gray-400">{label}</span>
      <span className="break-words">{value || "(empty)"}</span>
    </div>
  );
}

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const { supabase } = await requireAdmin();

  const { data: sub } = await supabase
    .from("doctor_submissions")
    .select(
      "id, owner_id, doctor_id, status, data, consent_at, consent_version, submitted_at, review_note, verification"
    )
    .eq("id", id)
    .maybeSingle();
  if (!sub) notFound();

  const proposed = fromPayload(sub.data);

  // For an edit, work out which fields differ from the live profile
  let changed: string[] = [];
  if (sub.doctor_id) {
    const [docRes, locRes] = await Promise.all([
      supabase
        .from("doctors")
        .select(
          "full_name, pmdc_number, qualifications, practising_since, languages, gender, conditions_treated, bio, specialties(slug)"
        )
        .eq("id", sub.doctor_id)
        .maybeSingle(),
      supabase
        .from("practice_locations")
        .select("id, hospital_id, fee_pkr, days, start_time, end_time")
        .eq("doctor_id", sub.doctor_id)
        .eq("active", true),
    ]);
    if (docRes.data) {
      changed = changedFields(
        fromLive(
          docRes.data as unknown as LiveDoctor,
          (locRes.data ?? []) as unknown as LiveLocation[]
        ),
        proposed
      );
    }
  }

  // Names of existing facilities chosen by the doctor
  const hospitalIds = proposed.locations.map((l) => l.hospitalId).filter(Boolean);
  const hospitalNames = new Map<string, string>();
  if (hospitalIds.length > 0) {
    const { data } = await supabase
      .from("hospitals")
      .select("id, name, area")
      .in("id", hospitalIds);
    (data ?? []).forEach((h) => hospitalNames.set(h.id, `${h.name} (${h.area})`));
  }

  // Temporary private link to the certificate, only for files in the submitter's own folder
  let certUrl: string | null = null;
  let certProblem = "";
  if (proposed.certificatePath) {
    if (proposed.certificatePath.startsWith(`${sub.owner_id}/`)) {
      const { data } = await supabase.storage
        .from("doctor-documents")
        .createSignedUrl(proposed.certificatePath, 300);
      certUrl = data?.signedUrl ?? null;
      if (!certUrl) certProblem = "The file could not be found.";
    } else {
      certProblem = "The file path points outside the doctor's own folder. Do not trust it.";
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">{proposed.fullName || "(no name)"}</h1>
      <p className="mt-1 text-sm text-gray-400">
        {sub.doctor_id ? "Edit of a live profile" : "New profile"} · status: {sub.status}
      </p>

      {sub.doctor_id && (
        <p className="mt-4 rounded border border-yellow-700 p-3 text-sm text-yellow-500">
          Changed fields: {changed.length ? changed.join(", ") : "none detected"}
        </p>
      )}

      <h2 className="mt-8 text-lg font-semibold">Proposed profile</h2>
      <div className="mt-2">
        <Field label="Registration number" value={proposed.pmdc} />
        <Field label="Specialty" value={proposed.specialty} />
        <Field label="Qualifications" value={proposed.qualifications} />
        <Field label="Practising since" value={proposed.since} />
        <Field label="Languages" value={proposed.languages.join(", ")} />
        <Field label="Gender" value={proposed.gender} />
        <Field label="Conditions treated" value={proposed.conditions} />
        <Field label="Bio" value={proposed.bio} />
      </div>

      <h2 className="mt-8 text-lg font-semibold">Places</h2>
      <div className="mt-2 space-y-3">
        {proposed.locations.map((l, i) => (
          <div key={i} className="rounded-lg border border-gray-700 p-3 text-sm">
            <p className="font-semibold">
              {l.hospitalId
                ? hospitalNames.get(l.hospitalId) ?? "Existing facility (not found)"
                : `NEW FACILITY: ${l.facility.name}`}
            </p>
            {!l.hospitalId && (
              <p className="text-gray-400">
                {l.facility.area} · {l.facility.address} · {l.facility.phone || "no phone given"}
              </p>
            )}
            <p className="mt-1">
              PKR {l.fee} · {l.days.join(", ")} · {l.start} to {l.end}
            </p>
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Registration certificate</h2>
      <div className="mt-2 text-sm">
        {certUrl && (
          <a href={certUrl} target="_blank" rel="noreferrer" className="underline">
            Open certificate (link expires in 5 minutes)
          </a>
        )}
        {certProblem && <p className="text-red-500">{certProblem}</p>}
        {!proposed.certificatePath && <p className="text-gray-400">None uploaded.</p>}
      </div>

      <h2 className="mt-8 text-lg font-semibold">Consent</h2>
      <p className="mt-2 text-sm text-gray-400">
        Version {sub.consent_version ?? "none"} · recorded{" "}
        {sub.consent_at ? new Date(sub.consent_at).toISOString().slice(0, 16).replace("T", " ") + " UTC" : "never"}
      </p>

      {sub.review_note && (
        <p className="mt-4 text-sm text-gray-400">Previous note to the doctor: {sub.review_note}</p>
      )}

      <h2 className="mt-8 text-lg font-semibold">Verification</h2>
      <p className="mt-1 text-xs text-gray-500">
        Look up the registration number on the official council register, then phone the
        facility on its own published number (not a number from the form).{" "}
        <a href="https://pmdc.pk" target="_blank" rel="noreferrer" className="underline">
          Open the council website
        </a>
      </p>
      <ReviewPanel id={sub.id} status={sub.status} initial={sub.verification} />
    </>
  );
}

export default function SubmissionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-2xl p-6 pb-24">
      <Link href="/admin" className="mb-4 inline-block text-sm text-gray-400 underline">
        Back to queue
      </Link>
      <Suspense fallback={<p>Loading...</p>}>
        <Detail params={params} />
      </Suspense>
    </main>
  );
}