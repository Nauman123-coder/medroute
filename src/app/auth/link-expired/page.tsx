import Link from "next/link";

export default function LinkExpiredPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">This link is no longer valid</h1>
      <p className="mt-3 text-sm text-gray-400">
        Email links expire or can only be used once. If you were confirming your
        email, it may already be confirmed, so try logging in. Otherwise,
        request a new link.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/forgot-password"
          className="rounded bg-white px-4 py-2 text-sm font-medium text-black">
          Reset password
        </Link>
        <Link href="/login" className="rounded border border-gray-600 px-4 py-2 text-sm">
          Back to log in
        </Link>
      </div>
    </main>
  );
}