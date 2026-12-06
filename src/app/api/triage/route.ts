import { NextResponse } from "next/server";
import { decide } from "@/lib/pipeline";

const MIN_LEN = 3;
const MAX_LEN = 1000;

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

  const d = await decide(text);

  if (d.kind === "emergency") {
    return NextResponse.json({ kind: "emergency", message: d.message });
  }

  if (d.reason) console.error("Triage fallback:", d.reason);
  return NextResponse.json({ kind: "result", source: d.source, triage: d.triage });
}