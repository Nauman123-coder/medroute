import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { connection } from "next/server";

export default async function AuthNav() {
    await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const loggedIn = !!data?.claims;

  return (
    <nav className="mb-8 flex gap-4 text-sm">
      {loggedIn ? (
        <Link href="/account" className="underline">
          My account
        </Link>
      ) : (
        <>
          <Link href="/login" className="underline">
            Log in
          </Link>
          <Link href="/signup" className="underline">
            Create account
          </Link>
        </>
      )}
    </nav>
  );
}