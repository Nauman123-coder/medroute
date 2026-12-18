"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type Triage = {
  specialty: string;
  urgency: "emergency" | "urgent" | "routine";
  red_flag: boolean;
  explanation: string;
};

type ApiResult =
  | { kind: "emergency"; message: string }
  | { kind: "result"; source: "model" | "fallback"; triage: Triage };

const LABELS: Record<string, string> = {
  "general-physician": "General Physician",
  pediatrics: "Pediatrics",
  cardiology: "Cardiology",
  ent: "ENT",
  dermatology: "Dermatology",
  gynecology: "Gynecology & Obstetrics",
  orthopedics: "Orthopedics",
  neurology: "Neurology",
  gastroenterology: "Gastroenterology",
  psychiatry: "Psychiatry",
  ophthalmology: "Ophthalmology",
  urology: "Urology",
  pulmonology: "Pulmonology",
  dentistry: "Dentistry",
};

const URGENCY_TEXT: Record<Triage["urgency"], string> = {
  emergency: "Seek emergency care now",
  urgent: "Try to be seen within 24 hours",
  routine: "A routine appointment is appropriate",
};

export default function TriagePage() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Please try again.");
      } else {
        setResult(data as ApiResult);
      }
    } catch {
      setError("Network problem. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-2xl font-bold">Which doctor should I see?</h1>
      <p className="mt-2 text-sm text-gray-400">
        Describe your symptoms in your own words. This tool suggests which type of
        doctor to see. It is not a diagnosis and does not replace medical advice.
      </p>

      <form onSubmit={onSubmit} className="mt-6">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          maxLength={1000}
          placeholder="Example: my child has had a fever and ear pain for two days"
          className="w-full rounded border border-gray-700 bg-black p-3 text-sm"
        />
        <button
          type="submit"
          disabled={loading || text.trim().length < 3}
          className="mt-3 rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
        >
          {loading ? "Checking..." : "Find the right doctor"}
        </button>

            <p className="mt-2 text-xs text-gray-500">
            Your description is sent to an AI service to suggest a specialty and is
            not saved by Medroute. Please do not include your name, phone number,
            or address.{" "}
            <Link href="/privacy" className="underline">
              Privacy notice
            </Link>
            </p>
      </form>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      {result?.kind === "emergency" && (
        <section className="mt-6 rounded-lg border border-red-600 p-4">
          <h2 className="font-semibold text-red-500">This may be an emergency</h2>
          <p className="mt-2 text-sm">{result.message}</p>
        </section>
      )}

      {result?.kind === "result" && (
        <section className="mt-6 rounded-lg border border-gray-700 p-4">
          {result.source === "fallback" && (
            <p className="mb-3 rounded border border-yellow-700 p-3 text-sm text-yellow-500">
                We could not analyze your message automatically, so this is only a general
                suggestion. If your symptoms are severe, sudden, or getting worse, call
                Rescue 1122 or go to the nearest emergency department.
            </p>
          )}
          <p className="text-sm text-gray-400">Suggested specialty</p>
          <h2 className="text-xl font-semibold">
            {LABELS[result.triage.specialty] ?? result.triage.specialty}
          </h2>
          <p className="mt-1 text-sm font-medium">
            {URGENCY_TEXT[result.triage.urgency]}
          </p>
          <p className="mt-3 text-sm">{result.triage.explanation}</p>
          <Link
            href={`/doctors?specialty=${result.triage.specialty}`}
            className="mt-4 inline-block rounded bg-white px-4 py-2 text-sm font-medium text-black"
          >
            See {LABELS[result.triage.specialty]} doctors in Islamabad
          </Link>
          <p className="mt-3 text-xs text-gray-500">
            This is a routing suggestion, not a diagnosis.
          </p>
        </section>
      )}
    </main>
  );
}