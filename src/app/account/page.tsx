import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import LogoutButton from "./logout-button";
import { connection } from "next/server";

async function AccountContent() {
  await connection();
  const supabase = await createClient();

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", claims.sub)
    .maybeSingle();

  return (
    <>
      <h1 className="text-2xl font-bold">My account</h1>
      <section className="mt-6 rounded-lg border border-gray-700 p-4 text-sm">
        <p>Name: {profile?.full_name ?? "Not set"}</p>
        <p className="mt-1">Email: {claims.email}</p>
        <p className="mt-1">Role: {profile?.role ?? "patient"}</p>
      </section>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/triage"
          className="rounded bg-white px-4 py-2 text-sm font-medium text-black"
        >
          Find a doctor
        </Link>
        <Link
          href="/appointments"
          className="rounded border border-gray-600 px-4 py-2 text-sm"
        >
          My appointments
        </Link>

        <Link
          href="/doctor"
          className="rounded border border-gray-600 px-4 py-2 text-sm"
        >
          Doctor area
        </Link>

        {profile?.role === "admin" && (
          <Link
            href="/admin"
            className="rounded border border-gray-600 px-4 py-2 text-sm"
          >
            Admin
          </Link>
        )}
        <LogoutButton />
      </div>
    </>
  );
}

export default function AccountPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <Suspense fallback={<p>Loading...</p>}>
        <AccountContent />
      </Suspense>
    </main>
  );
}