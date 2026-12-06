import { checkEmergency } from "../src/lib/emergency";

const cases: [string, boolean][] = [
  ["I have severe chest pain and my left arm is numb", true],
  ["seene mein dard ho raha hai", true],
  ["my father can't breathe properly", true],
  ["he fainted and is not responding", true],
  ["I want to kill myself", true],
  ["she is vomiting blood", true],
  ["my child has had a fever and ear pain for two days", false],
  ["skin rash on my arm for a week", false],
  ["I want to diet and lose weight", false],
  ["mild headache since morning", false],
];

let failed = 0;
for (const [text, expected] of cases) {
  const result = checkEmergency(text);
  const ok = result.isEmergency === expected;
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  expected=${expected} got=${result.isEmergency}  | ${text}`);
}
console.log(failed === 0 ? "\nAll cases passed." : `\n${failed} case(s) failed.`);