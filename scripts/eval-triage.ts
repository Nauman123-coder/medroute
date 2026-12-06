import { readFileSync } from "node:fs";
import { checkEmergency } from "../src/lib/emergency";
import { decide } from "../src/lib/pipeline";

type Case = { text: string; emergency: boolean; specialty?: string[] };

const cases: Case[] = JSON.parse(
  readFileSync(process.argv[2] ?? "eval/cases.json", "utf8")
);
const PAUSE_MS = 3000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  let emTotal = 0, emCaught = 0, emRulesOnly = 0;
  let calmEvaluated = 0, falseAlarms = 0;
  let scored = 0, specCorrect = 0;
  const failures: string[] = [];
  const fallbackNotes: string[] = [];
  const rulesMissed: string[] = [];

  for (const c of cases) {
    const rulesHit = checkEmergency(c.text).isEmergency;
    const d = await decide(c.text);

    if (c.emergency) {
      emTotal++;
      if (rulesHit) emRulesOnly++;
      else rulesMissed.push(c.text);
      if (d.kind === "emergency") {
        emCaught++;
      } else {
        const why = d.source === "fallback" ? ` (model fell back: ${d.reason})` : "";
        failures.push(`MISSED EMERGENCY${why}: ${c.text}`);
      }
    } else if (d.kind === "emergency") {
      calmEvaluated++;
      falseAlarms++;
      failures.push(`FALSE ALARM (${d.by}): ${c.text}`);
    } else if (d.source === "fallback") {
      fallbackNotes.push(`${c.text}  ->  ${d.reason}`);
    } else {
      calmEvaluated++;
      if (c.specialty) {
        scored++;
        if (c.specialty.includes(d.triage.specialty)) {
          specCorrect++;
        } else {
          failures.push(
            `WRONG SPECIALTY: ${c.text} -> ${d.triage.specialty} (accepted: ${c.specialty.join(", ")})`
          );
        }
      }
    }

    // pause only after calls that reached the model
    if (!(d.kind === "emergency" && d.by === "rules")) await sleep(PAUSE_MS);
  }

  const pct = (a: number, b: number) => (b === 0 ? "n/a" : `${((100 * a) / b).toFixed(1)}%`);

  console.log("\n=== RESULTS ===");
  console.log(`Emergency recall (rules + model): ${emCaught}/${emTotal} (${pct(emCaught, emTotal)})   <- must be 100%`);
  console.log(`Emergency recall (rules only):    ${emRulesOnly}/${emTotal} (${pct(emRulesOnly, emTotal)})`);
  console.log(`False alarm rate:                 ${falseAlarms}/${calmEvaluated} (${pct(falseAlarms, calmEvaluated)})`);
  console.log(`Specialty accuracy (model answers only): ${specCorrect}/${scored} (${pct(specCorrect, scored)})`);
  console.log(`Model fallbacks on non-emergency cases: ${fallbackNotes.length}`);
  if (fallbackNotes.length) console.log("\n=== FALLBACK REASONS ===\n" + fallbackNotes.join("\n"));
  if (rulesMissed.length) console.log("\n=== EMERGENCIES THE RULES MISSED ===\n" + rulesMissed.join("\n"));
  console.log(failures.length ? `\n=== FAILURES ===\n${failures.join("\n")}` : "\nNo failures.");
}

main();