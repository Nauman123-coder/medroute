import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-gray-400">
        This page does not exist or has moved.
      </p>
      <Link
        href="/"
        className="mt-4 inline-block rounded bg-white px-4 py-2 text-sm font-medium text-black"
      >
        Go to the home page
      </Link>
    </main>
  );
}