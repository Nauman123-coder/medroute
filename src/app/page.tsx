import Link from "next/link";
import { Suspense } from "react";
import AuthNav from "@/components/auth-nav";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center p-6">
      <Suspense fallback={<div className="mb-8 h-5" />}>
        <AuthNav />
      </Suspense>
      <h1 className="text-3xl font-bold">Medroute</h1>
      <p className="mt-3 text-gray-400">
        Find the right type of doctor in Islamabad. Describe your symptoms, get
        a suggested specialty, and browse doctors with their timings, fees, and
        locations.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/triage"
          className="rounded bg-white px-5 py-3 text-sm font-medium text-black"
        >
          Describe my symptoms
        </Link>
        <Link
          href="/doctors"
          className="rounded border border-gray-600 px-5 py-3 text-sm font-medium"
        >
          Browse all doctors
        </Link>

        <Link
          href="/doctor"
          className="rounded border border-gray-600 px-5 py-3 text-sm font-medium"
        >
          I am a doctor
        </Link>
      </div>



      <p className="mt-10 rounded border border-gray-700 p-3 text-xs text-gray-400">
        Medroute suggests which type of doctor to see. It does not diagnose
        conditions and is not a substitute for professional medical advice. In
        an emergency, call Rescue 1122 or go to the nearest emergency
        department.
      </p>
      <p className="mt-3 text-xs text-gray-500">
      Test version. All doctors and hospitals shown are sample data.{" "}
      </p>
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
    </main>
  );
}