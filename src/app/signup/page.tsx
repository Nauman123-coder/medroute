"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// With "Confirm email" on, Supabase hides whether an address is already registered.
// Set to true only if you accept that anyone can test which emails have accounts.
const REVEAL_EXISTING_EMAIL = false;

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [exists, setExists] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setExists(false);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }

    setLoading(true);
    const { data, error } = await createClient().auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=/account`,
      },
    });
    setLoading(false);

    if (error) {
      if (error.code === "user_already_exists" || /already registered/i.test(error.message)) {
        setExists(true);
      } else {
        setError(error.message);
      }
      return;
    }

    if (data.session) {
      router.push("/account");
      router.refresh();
      return;
    }

    if (REVEAL_EXISTING_EMAIL && data.user?.identities?.length === 0) {
      setExists(true);
      return;
    }

    router.push("/signup/check-email");
  }

  const field = "w-full rounded border border-gray-700 bg-black p-2 text-sm";

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Create account</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <input className={field} placeholder="Full name" value={fullName}
          onChange={(e) => setFullName(e.target.value)} required />
        <input className={field} type="email" placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)} required />
        <input className={field} type="password" placeholder="Password (at least 8 characters)"
          value={password} onChange={(e) => setPassword(e.target.value)} required />
        <input className={field} type="password" placeholder="Confirm password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        <label className="flex items-start gap-2 text-xs text-gray-400">
          <input type="checkbox" checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5" />
          <span>
            I understand this is a test version. Medroute suggests which type of
            doctor to see and does not give medical advice or diagnoses.
          </span>
        </label>
        <button type="submit" disabled={loading || !agreed}
          className="w-full rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
          {loading ? "Creating..." : "Create account"}
        </button>
      </form>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}
      {exists && (
        <p className="mt-4 rounded border border-yellow-700 p-3 text-sm text-yellow-500">
          An account with this email already exists.{" "}
          <Link href="/login" className="underline">Log in</Link> or{" "}
          <Link href="/forgot-password" className="underline">reset your password</Link>.
        </p>
      )}

      <p className="mt-6 text-sm text-gray-400">
        Already registered?{" "}
        <Link href="/login" className="underline">Log in</Link>
      </p>
    </main>
  );
}