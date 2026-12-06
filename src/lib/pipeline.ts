import { checkEmergency, EMERGENCY_MESSAGE } from "./emergency";
import { triageSymptoms, type Triage } from "./triage";

export type Decision =
  | { kind: "emergency"; by: "rules" | "model"; message: string }
  | { kind: "result"; source: "model" | "fallback"; triage: Triage; reason?: string };

export async function decide(text: string): Promise<Decision> {
  // Layer 1: rules, no model involved
  const rule = checkEmergency(text);
  if (rule.isEmergency) {
    return { kind: "emergency", by: "rules", message: rule.message };
  }

  // Layer 2: the model, validated inside triageSymptoms
  const outcome = await triageSymptoms(text);
  const t = outcome.triage;

  if (outcome.source === "model" && (t.red_flag || t.urgency === "emergency")) {
    return { kind: "emergency", by: "model", message: EMERGENCY_MESSAGE };
  }

  return {
    kind: "result",
    source: outcome.source,
    triage: t,
    reason: outcome.source === "fallback" ? outcome.reason : undefined,
  };
}