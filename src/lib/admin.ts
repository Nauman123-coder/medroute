import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function requireAdmin() {
  await connection();
  const supabase = await createClient();

  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) notFound();

  const { data: ok } = await supabase.rpc("is_admin");
  if (ok !== true) notFound();

  return { supabase, uid: auth.claims.sub as string };
}