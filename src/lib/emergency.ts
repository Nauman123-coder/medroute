export type EmergencyCategory =
  | "cardiac"
  | "breathing"
  | "stroke"
  | "bleeding"
  | "consciousness"
  | "self_harm"
  | "poisoning"
  | "allergy";

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKC")
    .replace(/['’]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const RED_FLAGS: Record<EmergencyCategory, string[]> = {
  cardiac: [
    "chest pain", "chest tightness", "chest pressure", "pressure in my chest",
    "heart attack", "pain in my chest", "crushing pain",
    "seene mein dard", "seenay mein dard", "sine mein dard", "dil ka daura",
    "سینے میں درد",
  ],
  breathing: [
    "cant breathe", "cannot breathe", "can not breathe", "difficulty breathing",
    "trouble breathing", "struggling to breathe", "not able to breathe",
    "gasping", "turning blue",
    "saans nahi aa rahi", "saans nahi aa raha", "saans lene mein takleef",
    "سانس نہیں",
  ],
  stroke: [
    "face drooping", "slurred speech", "sudden weakness", "sudden numbness",
    "cant move my arm", "cant move my leg", "sudden confusion",
    "worst headache of my life", "paralysis",
    "zuban lad kharai", "chehra tedha",
  ],
  bleeding: [
    "heavy bleeding", "bleeding heavily", "wont stop bleeding", "severe bleeding",
    "vomiting blood", "coughing blood", "coughing up blood", "blood in vomit",
    "khoon bahut beh raha", "khoon ki ulti",
  ],
  consciousness: [
    "unconscious", "passed out", "not responding", "unresponsive",
    "seizure", "convulsion", "convulsions", "fainted",
    "behosh", "dora pad raha",
  ],
  self_harm: [
    "suicide", "suicidal", "kill myself", "want to die", "end my life",
    "self harm", "hurt myself", "dont want to live",
    "khudkushi", "marna chahta", "marna chahti", "jaan dena chahta",
  ],
  poisoning: [
    "overdose", "swallowed poison", "drank poison", "poisoning", "took too many pills",
    "zeher", "zehreela",
  ],
  allergy: [
    "throat swelling", "throat is closing", "swollen tongue", "anaphylaxis",
    "face swelling", "lips swelling",
  ],
};

const PATTERNS = (Object.entries(RED_FLAGS) as [EmergencyCategory, string[]][]).map(
  ([category, phrases]) => ({
    category,
    phrases: phrases.map((p) => ` ${normalize(p)} `),
  })
);

export type EmergencyResult =
  | { isEmergency: false }
  | { isEmergency: true; category: EmergencyCategory; matched: string; message: string };

export const EMERGENCY_MESSAGE =
  "What you describe may be a medical emergency. Do not wait for an appointment. " +
  "Call Rescue 1122 now or go to the nearest hospital emergency department. " +
  "If someone is with you, ask them to help you right away.";

const SELF_HARM_MESSAGE =
  "I'm really sorry you're going through this. Your safety matters most right now. " +
  "Please contact emergency services (Rescue 1122) or go to the nearest emergency department, " +
  "and reach out to someone you trust to stay with you. You do not have to handle this alone.";

export function checkEmergency(input: string): EmergencyResult {
  const text = ` ${normalize(input)} `;
  for (const { category, phrases } of PATTERNS) {
    for (const phrase of phrases) {
      if (text.includes(phrase)) {
        return {
          isEmergency: true,
          category,
          matched: phrase.trim(),
          message: category === "self_harm" ? SELF_HARM_MESSAGE : EMERGENCY_MESSAGE,
        };
      }
    }
  }
  return { isEmergency: false };
}