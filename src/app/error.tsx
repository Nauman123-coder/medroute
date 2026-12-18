"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto max-w-md p-6">
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="mt-2 text-sm text-gray-400">
        Please try again. If you need urgent medical help, call Rescue 1122.
      </p>
      <button
        onClick={reset}
        className="mt-4 rounded bg-white px-4 py-2 text-sm font-medium text-black"
      >
        Try again
      </button>
    </main>
  );
}