import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import ResetForm from "./reset-form";

async function Guard() {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // Only reachable after opening a valid reset link, which creates a session.
  if (!data?.claims) redirect("/auth/link-expired");
  return <ResetForm />;
}

export default function ResetPasswordPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <Suspense fallback={<p className="mt-4">Loading...</p>}>
        <Guard />
      </Suspense>
    </main>
  );
}