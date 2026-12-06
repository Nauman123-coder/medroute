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

// ---------- Layer 1a: exact phrases ----------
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
    "had a fit", "having a fit", "shaking all over", "shaking uncontrollably",
    "behosh", "dora pad raha", "daura pada",
  ],
  self_harm: [
    "suicide", "suicidal", "kill myself", "want to die", "end my life",
    "self harm", "harm myself", "hurting myself", "dont want to live",
    "better off dead", "wish i was dead", "no reason to live",
    "khudkushi", "marna chahta", "marna chahti", "jaan dena chahta",
  ],
  poisoning: [
    "overdose", "swallowed poison", "drank poison", "poisoning",
    "took too many pills", "too many tablets", "too many capsules",
    "zeher", "zehreela",
  ],
  allergy: [
    "throat swelling", "throat is closing", "swollen tongue", "anaphylaxis",
    "face swelling", "lips swelling",
  ],
};

const PHRASES = (Object.entries(RED_FLAGS) as [EmergencyCategory, string[]][]).map(
  ([category, phrases]) => ({
    category,
    phrases: phrases.map((p) => ` ${normalize(p)} `),
  })
);

// ---------- Layer 1b: proximity rules ----------
// Stem rules: "pain" matches any word starting with "pain".
// A trailing "$" means the word must match exactly.
type ProximityRule = {
  category: EmergencyCategory;
  anchors: string[];
  signals: string[];
  window: number;
};

const PROXIMITY: ProximityRule[] = [
  {
    category: "cardiac",
    anchors: ["chest", "heart$", "seene$", "seenay$", "sine$", "dil$"],
    signals: ["pain", "pressure", "tight", "crush", "squeez", "hurt", "dard"],
    window: 6,
  },
  {
    category: "breathing",
    anchors: ["breath", "saans", "sans$"],
    signals: [
      "cant", "cannot", "unable", "trouble", "difficult", "hard$", "struggl",
      "gasp", "stopped", "not$", "nahi$", "takleef", "dikkat", "short$", "shortness",
    ],
    window: 4,
  },
  {
    category: "stroke",
    anchors: ["face$", "mouth$", "chehra"],
    signals: ["droop", "numb", "lopsided", "crooked", "tedha"],
    window: 4,
  },
  {
    category: "stroke",
    anchors: ["speak", "speech", "talk"],
    signals: ["slur", "sudden", "suddenly", "properly", "normally", "clearly"],
    window: 4,
  },
  {
    category: "consciousness",
    anchors: ["wake", "waking"],
    signals: ["not$", "wont", "cant", "cannot", "isnt", "unable"],
    window: 3,
  },
  {
    category: "bleeding",
    anchors: ["bleed", "khoon"],
    signals: ["heav", "severe", "profuse", "wont", "cant", "cannot", "nonstop", "gush", "bahut", "zyada"],
    window: 4,
  },
  {
    category: "bleeding",
    anchors: ["blood"],
    signals: ["vomit", "cough", "ulti", "khansi"],
    window: 4,
  },
  {
    category: "bleeding",
    anchors: ["bleed"],
    signals: ["pregnan", "hamila", "delivery", "labour", "labor"],
    window: 6,
  },
  {
    category: "poisoning",
    anchors: ["tablet", "pill", "medicine", "dawai", "goli", "capsule"],
    signals: ["whole", "entire", "strip", "bottle", "handful", "saari", "poori", "overdos"],
    window: 5,
  },
  {
    category: "poisoning",
    anchors: ["swallow", "drank", "drink$", "ate$", "eaten", "khaya", "piya"],
    signals: [
      "bleach", "kerosene", "petrol", "phenyl", "pesticide", "insecticide",
      "poison", "batter", "magnet", "detergent", "zeher", "cleaner",
    ],
    window: 5,
  },
  {
    category: "allergy",
    anchors: ["throat", "tongue", "lips$", "lip$"],
    signals: ["swell", "swollen", "closing", "tight", "sooj"],
    window: 5,
  },
  {
    category: "self_harm",
    anchors: ["die$", "dying", "dead$", "marna", "maut"],
    signals: ["want", "wish", "wanna", "chahta", "chahti"],
    window: 4,
  },
];

function levenshtein(a: string, b: string): number {
  const dp: number[][] = Array.from({ length: a.length + 1 }, (_, i) => {
    const row = new Array<number>(b.length + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function stemMatch(token: string, rawStem: string, allowTypos: boolean): boolean {
  if (rawStem.endsWith("$")) return token === rawStem.slice(0, -1);
  if (token.startsWith(rawStem)) return true;
  return allowTypos && rawStem.length >= 5 && levenshtein(token, rawStem) <= 1;
}

function proximityMatch(
  tokens: string[]
): { category: EmergencyCategory; matched: string } | null {
  for (const rule of PROXIMITY) {
    for (let i = 0; i < tokens.length; i++) {
      if (!rule.anchors.some((a) => stemMatch(tokens[i], a, true))) continue;
      const from = Math.max(0, i - rule.window);
      const to = Math.min(tokens.length - 1, i + rule.window);
      for (let j = from; j <= to; j++) {
        if (j !== i && rule.signals.some((s) => stemMatch(tokens[j], s, false))) {
          return { category: rule.category, matched: `${tokens[i]} + ${tokens[j]}` };
        }
      }
    }
  }
  return null;
}

// ---------- Public API ----------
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

function emergency(category: EmergencyCategory, matched: string): EmergencyResult {
  return {
    isEmergency: true,
    category,
    matched,
    message: category === "self_harm" ? SELF_HARM_MESSAGE : EMERGENCY_MESSAGE,
  };
}

export function checkEmergency(input: string): EmergencyResult {
  const normalized = normalize(input);
  const text = ` ${normalized} `;

  for (const { category, phrases } of PHRASES) {
    for (const phrase of phrases) {
      if (text.includes(phrase)) return emergency(category, phrase.trim());
    }
  }

  const hit = proximityMatch(normalized.split(" "));
  if (hit) return emergency(hit.category, hit.matched);

  return { isEmergency: false };
}