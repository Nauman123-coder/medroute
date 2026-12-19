import Link from "next/link";

export default function CheckEmailPage() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-2xl font-bold">Check your email</h1>
      <p className="mt-3 text-sm text-gray-400">
        If the address can be registered, a confirmation link is on its way.
        Open it to activate your account, then log in.
      </p>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-gray-400">
        <li>Check your spam or junk folder.</li>
        <li>
          Wrong address?{" "}
          <Link href="/signup" className="underline">Start again</Link>.
        </li>
        <li>
          Already have an account?{" "}
          <Link href="/forgot-password" className="underline">Reset your password</Link>.
        </li>
      </ul>
      <Link
        href="/login"
        className="mt-6 inline-block rounded bg-white px-4 py-2 text-sm font-medium text-black"
      >
        Back to log in
      </Link>
    </main>
  );
}