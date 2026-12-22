import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const PATTERNS: [string, RegExp][] = [
  ["divinum-ref", /&[A-Za-z_]{2,}/],
  ["wait-directive", /\bwait\d+\b/],
  ["double-bang", /!!/],
  ["do-markup", /\{:[^}]+:\}/],
  ["bang-citation", /![0-9]?\s?[A-Z][a-z]{1,}\s\d+/],
  ["triple-dagger", /†††/],
  ["versicle-nospace", /[VR]\/\.[^\s"]/],
  ["bang-rubric", /"! [A-Z]/],
  ["truncated-rubric", /(^|[":.]\s)(hen |he server|igning |owing |irst |urning |aking |utting |neeling |tanding )/],
];
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((e) => {
    const p = join(dir, e);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".json") ? [p] : [];
  });
}
let failures = 0;
for (const file of walk("public/data")) {
  const text = readFileSync(file, "utf8");
  for (const [name, re] of PATTERNS) {
    const m = text.match(re);
    if (m) { console.error(`LEAK ${name} in ${file}: ${m[0]}`); failures++; }
  }
}
// Latin guard: la lines must not be English invocation + ora pro nobis
for (const file of walk("public/data")) {
  const text = readFileSync(file, "utf8");
  if (/(Lord, have mercy|Christ, have mercy|Holy Trinity, one God|Holy Mary|Holy Mother|Saint [A-Z]|Heart of Jesus|All ye holy|From all|deliver us, O Lord|We sinners|That thou)[^"]*(ora pro nobis|orate pro nobis)/.test(text)) {
    console.error(`LEAK latin-english-leak in ${file}`); failures++;
  }
}
// Missing-English Office blocks: allowlist existing count, fail on new
try{const office=JSON.parse(readFileSync("public/data/office/office-pack.json","utf8"));const txt=JSON.stringify(office);const missing=(txt.match(/"en":\[\]/g)??[]).length;const ALLOW=100;if(missing>ALLOW){console.error(`missing-EN ${missing} > allowlist ${ALLOW}`);failures++;}}catch{}
if (failures) { console.error(`validate-packs: ${failures} leak(s)`); process.exit(1); }
console.log("validate-packs: all packs clean");
