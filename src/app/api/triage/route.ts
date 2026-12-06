import { NextResponse } from "next/server";
import { checkEmergency, EMERGENCY_MESSAGE } from "@/lib/emergency";
import { triageSymptoms } from "@/lib/triage";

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

  // Layer 1: rules, no model involved
  const rule = checkEmergency(text);
  if (rule.isEmergency) {
    return NextResponse.json({ kind: "emergency", message: rule.message });
  }

  // Layer 2: the model, validated by Zod inside triageSymptoms
  const outcome = await triageSymptoms(text);
  if (outcome.source === "fallback") {
    console.error("Triage fallback:", outcome.reason);
  }

  const t = outcome.triage;
  if (outcome.source === "model" && (t.red_flag || t.urgency === "emergency")) {
    return NextResponse.json({ kind: "emergency", message: EMERGENCY_MESSAGE });
  }

  return NextResponse.json({ kind: "result", source: outcome.source, triage: t });
}