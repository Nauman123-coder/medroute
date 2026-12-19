"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error } = await createClient().auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password` }
    );
    setLoading(false);

    if (error?.status === 429) {
      setError("Too many requests. Please wait a few minutes and try again.");
      return;
    }
    // Same message whether or not the account exists, so the form cannot be used to probe emails.
    setSent(true);
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Reset your password</h1>

      {sent ? (
        <>
          <p className="mt-4 text-sm text-gray-400">
            If an account exists for that email, a reset link is on its way.
            Check your spam folder if you do not see it.
          </p>
          <Link href="/login"
            className="mt-6 inline-block rounded bg-white px-4 py-2 text-sm font-medium text-black">
            Back to log in
          </Link>
        </>
      ) : (
        <>
          <p className="mt-3 text-sm text-gray-400">
            Enter your email and we will send you a link to choose a new password.
          </p>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <input
              className="w-full rounded border border-gray-700 bg-black p-2 text-sm"
              type="email" placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} required
            />
            <button type="submit" disabled={loading}
              className="w-full rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>
          {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
          <p className="mt-6 text-sm text-gray-400">
            <Link href="/login" className="underline">Back to log in</Link>
          </p>
        </>
      )}
    </main>
  );
}