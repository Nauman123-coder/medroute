import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import PauseButton from "./pause-button";

async function DoctorHub() {
  await connection();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) redirect("/login?next=%2Fdoctor");
  const uid = auth.claims.sub;

  const [subRes, docRes] = await Promise.all([
    supabase
      .from("doctor_submissions")
      .select("id, status, review_note")
      .eq("owner_id", uid)
      .in("status", ["draft", "submitted", "rejected"])
      .maybeSingle(),
    supabase
      .from("doctors")
      .select("id, full_name, status, specialties(name)")
      .eq("owner_id", uid)
      .maybeSingle(),
  ]);

  const sub = subRes.data;
  const doc = docRes.data as unknown as {
    id: string;
    full_name: string;
    status: string;
    specialties: { name: string } | null;
  } | null;

  const button = "inline-block rounded bg-white px-4 py-2 text-sm font-medium text-black";

  return (
    <>
      <h1 className="text-2xl font-bold">Doctor area</h1>

      {!doc && !sub && (
        <section className="mt-6 text-sm">
          <p className="text-gray-400">
            Create your profile so patients in Islamabad can find you. You will need
            your medical registration number, a photo or PDF of your registration
            certificate, and the details of where you see patients: address, fee,
            days, and hours.
          </p>
          <p className="mt-3 text-gray-400">
            Every profile is checked before it goes live. We verify your registration
            and contact your facility. Nothing is shown to patients until then.
          </p>
          <Link href="/doctor/profile" className={`${button} mt-5`}>
            Start your profile
          </Link>
        </section>
      )}

      {sub?.status === "draft" && (
        <section className="mt-6 rounded-lg border border-gray-700 p-4 text-sm">
          <p className="font-semibold">You have an unsent draft</p>
          <p className="mt-1 text-gray-400">It has not been submitted for review yet.</p>
          <Link href="/doctor/profile" className={`${button} mt-4`}>
            Continue
          </Link>
        </section>
      )}

      {sub?.status === "submitted" && (
        <section className="mt-6 rounded-lg border border-yellow-700 p-4 text-sm">
          <p className="font-semibold text-yellow-500">Under review</p>
          <p className="mt-1 text-gray-400">
            We are checking your details. You cannot edit while the review is in
            progress. We will contact you when it is done.
          </p>
        </section>
      )}

      {sub?.status === "rejected" && (
        <section className="mt-6 rounded-lg border border-red-700 p-4 text-sm">
          <p className="font-semibold text-red-500">Changes requested</p>
          <p className="mt-1">{sub.review_note}</p>
          <Link href="/doctor/profile" className={`${button} mt-4`}>
            Fix and resubmit
          </Link>
        </section>
      )}

      {doc && (
        <section className="mt-6 rounded-lg border border-gray-700 p-4 text-sm">
          <p className="text-gray-400">Your public profile</p>
          <p className="mt-1 text-lg font-semibold">{doc.full_name}</p>
          <p className="text-gray-400">{doc.specialties?.name}</p>
          <p className="mt-2">
            Status:{" "}
            {doc.status === "approved" && "Live to patients"}
            {doc.status === "hidden" && "Paused (not visible to patients)"}
            {doc.status === "removed" && "Removed. Contact us."}
          </p>
          {!sub && doc.status !== "removed" && (
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/doctor/profile" className={button}>
                Edit profile
              </Link>
              <PauseButton paused={doc.status === "hidden"} />
            </div>
          )}
          <p className="mt-3 text-xs text-gray-500">
            Changes you make are reviewed before they go live. Until then, patients
            keep seeing your current profile.
          </p>
        </section>
      )}
    </>
  );
}

export default function DoctorPage() {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/account" className="mb-4 inline-block text-sm text-gray-400 underline">
        Back to account
      </Link>
      <Suspense fallback={<p>Loading...</p>}>
        <DoctorHub />
      </Suspense>
    </main>
  );
}