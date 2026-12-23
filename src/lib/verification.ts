export type Evidence = { url: string; note: string; source: "manual" | "ai" };

export type Verification = {
  register_valid: boolean;
  register_note: string;
  facility_confirmed: boolean;
  facility_note: string;
  evidence: Evidence[];
};

export function parseVerification(v: unknown): Verification {
  const o =
    v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const raw = Array.isArray(o.evidence) ? o.evidence : [];

  return {
    register_valid: o.register_valid === true,
    register_note: typeof o.register_note === "string" ? o.register_note : "",
    facility_confirmed: o.facility_confirmed === true,
    facility_note: typeof o.facility_note === "string" ? o.facility_note : "",
    evidence: raw
      .filter((e) => e && typeof e === "object")
      .map((e) => {
        const x = e as Record<string, unknown>;
        return {
          url: String(x.url ?? ""),
          note: String(x.note ?? ""),
          source: x.source === "ai" ? ("ai" as const) : ("manual" as const),
        };
      })
      // only real web links are ever shown as links
      .filter((e) => /^https?:\/\//i.test(e.url)),
  };
}