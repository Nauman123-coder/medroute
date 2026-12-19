"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setError(
        error.code === "same_password"
          ? "Please choose a password you have not used before."
          : "Could not update the password. Please request a new link."
      );
      return;
    }
    router.push("/account");
    router.refresh();
  }

  const field = "w-full rounded border border-gray-700 bg-black p-2 text-sm";

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4">
      <input className={field} type="password" placeholder="New password (at least 8 characters)"
        value={password} onChange={(e) => setPassword(e.target.value)} required />
      <input className={field} type="password" placeholder="Confirm new password"
        value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      <button type="submit" disabled={loading}
        className="w-full rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50">
        {loading ? "Saving..." : "Save new password"}
      </button>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </form>
  );
}