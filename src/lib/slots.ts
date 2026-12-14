export type SlotDay = {
  date: string; // Pakistan calendar date, e.g. "2026-12-14"
  label: string; // e.g. "Mon 14 Dec"
  slots: { iso: string; time: string }[];
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const SLOT_MINUTES = 30;
const PK_OFFSET = "+05:00";
const MIN_LEAD_MS = 60 * 60 * 1000; // hide slots starting within the next hour

const pad = (n: number) => String(n).padStart(2, "0");

function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function buildSlotDays(opts: {
  days: string[]; // e.g. ["Mon", "Wed"]
  startTime: string; // "16:00:00"
  endTime: string; // "20:00:00"
  taken: string[]; // ISO timestamps of booked slots
  now: Date;
  horizonDays?: number;
}): SlotDay[] {
  const { days, startTime, endTime, taken, now } = opts;
  const horizon = opts.horizonDays ?? 14;
  const takenSet = new Set(taken.map((t) => new Date(t).getTime()));

  // Today's calendar date in Pakistan, as YYYY-MM-DD
  const todayPk = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
  }).format(now);
  const [y, m, d] = todayPk.split("-").map(Number);

  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  const result: SlotDay[] = [];

  for (let i = 0; i < horizon; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i));
    const name = DAY_NAMES[day.getUTCDay()];
    if (!days.includes(name)) continue;

    const date = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
    const slots: { iso: string; time: string }[] = [];

    for (let min = start; min + SLOT_MINUTES <= end; min += SLOT_MINUTES) {
      const time = `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
      const iso = `${date}T${time}:00${PK_OFFSET}`;
      const instant = new Date(iso).getTime();
      if (instant <= now.getTime() + MIN_LEAD_MS) continue;
      if (takenSet.has(instant)) continue;
      slots.push({ iso, time });
    }

    if (slots.length > 0) {
      result.push({
        date,
        label: `${name} ${day.getUTCDate()} ${MONTH_NAMES[day.getUTCMonth()]}`,
        slots,
      });
    }
  }
  return result;
}