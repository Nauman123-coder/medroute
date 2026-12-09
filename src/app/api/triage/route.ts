import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { checkEmergency } from "@/lib/emergency";
import { decide } from "@/lib/pipeline";

const MIN_LEN = 3;
const MAX_LEN = 1000;

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

if (!redis) {
  console.warn("Rate limiting is disabled: Upstash variables are not set.");
}

// Limit 1: per visitor, to stop one person hammering the endpoint
const perIp = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(8, "1 m"),
      prefix: "medroute:ip",
    })
  : null;

// Limit 2: total model calls per day, so the bill or free quota can never run away
const dailyCap = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.fixedWindow(300, "1 d"),
      prefix: "medroute:daily",
    })
  : null;

async function allowed(request: Request): Promise<boolean> {
  if (!perIp || !dailyCap) return true;
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const visitor = await perIp.limit(ip);
    if (!visitor.success) return false;
    const daily = await dailyCap.limit("all");
    return daily.success;
  } catch (e) {
    // If the limiter itself is down, keep the service available.
    console.error("Rate limiter unavailable:", e instanceof Error ? e.message : e);
    return true;
  }
}

export async function POST(request: Request) {
  let text = "";
  try {
    const body = await request.json();
    text = typeof body?.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (text.length < MIN_LEN || text.length > MAX_LEN) {
    return NextResponse.json(
      { error: `Please enter between ${MIN_LEN} and ${MAX_LEN} characters.` },
      { status: 400 }
    );
  }

  // Safety first: the emergency rules are local and free, so they are never rate limited.
  const rule = checkEmergency(text);
  if (rule.isEmergency) {
    return NextResponse.json({ kind: "emergency", message: rule.message });
  }

  // Only calls that would spend model quota are limited.
  if (!(await allowed(request))) {
    return NextResponse.json(
      {
        error:
          "We are receiving a lot of requests right now. Please wait a minute and try again. If this is an emergency, call Rescue 1122 now.",
      },
      { status: 429 }
    );
  }

  const d = await decide(text);

  if (d.kind === "emergency") {
    return NextResponse.json({ kind: "emergency", message: d.message });
  }

  if (d.reason) console.error("Triage fallback:", d.reason);
  return NextResponse.json({ kind: "result", source: d.source, triage: d.triage });
}