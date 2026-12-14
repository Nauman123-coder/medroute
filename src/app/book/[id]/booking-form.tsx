"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { SlotDay } from "@/lib/slots";

const MESSAGES: Record<string, string> = {
  not_authenticated: "Please log in again.",
  outside_booking_window: "That time is outside the booking window.",
  doctor_not_available_that_day: "The doctor is not available that day.",
  outside_working_hours: "That time is outside the doctor's working hours.",
  bad_slot_alignment: "Please choose one of the listed times.",
  unknown_location: "This listing no longer exists.",
};

export default function BookingForm({
  locationId,
  days,
}: {
  locationId: string;
  days: SlotDay[];
}) {
  const router = useRouter();
  const [dayIndex, setDayIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (days.length === 0) {
    return (
      <p className="mt-6 text-sm text-yellow-500">
        No free slots in the next 14 days.
      </p>
    );
  }

  async function submit() {
    if (!selected) return;
    setLoading(true);
    setError("");
    const { error } = await createClient().rpc("request_appointment", {
      p_location: locationId,
      p_starts_at: selected,
    });
    setLoading(false);

    if (error) {
      if (error.code === "23505") {
        setError("Someone just booked that time. Please pick another.");
      } else {
        setError(
          MESSAGES[error.message] ??
            "Could not send the request. Please try again."
        );
      }
      return;
    }
    router.push("/appointments");
    router.refresh();
  }

  const day = days[dayIndex];

  return (
    <div className="mt-6">
      <p className="mb-2 text-sm text-gray-400">Choose a day</p>
      <div className="flex flex-wrap gap-2">
        {days.map((d, i) => (
          <button
            key={d.date}
            type="button"
            onClick={() => {
              setDayIndex(i);
              setSelected(null);
            }}
            className={`rounded border px-3 py-2 text-sm ${
              i === dayIndex ? "border-white bg-white text-black" : "border-gray-700"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      <p className="mb-2 mt-5 text-sm text-gray-400">Choose a time</p>
      <div className="flex flex-wrap gap-2">
        {day.slots.map((s) => (
          <button
            key={s.iso}
            type="button"
            onClick={() => setSelected(s.iso)}
            className={`rounded border px-3 py-2 text-sm ${
              s.iso === selected ? "border-white bg-white text-black" : "border-gray-700"
            }`}
          >
            {s.time}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={submit}
        disabled={!selected || loading}
        className="mt-6 rounded bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
      >
        {loading ? "Sending..." : "Send appointment request"}
      </button>
      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
    </div>
  );
}