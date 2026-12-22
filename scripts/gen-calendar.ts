import { writeFileSync } from "node:fs";
import { getLiturgicalMonth } from "../src/lib/liturgy/calendar";
async function main(){const out: Record<string, unknown> = {};
for (const y of [2026,2027,2028]) for (let m=1;m<=12;m++) for (const d of await getLiturgicalMonth(y,m)) out[d.date]=d;
writeFileSync("public/data/liturgical-calendar.json", JSON.stringify(out));
console.log(Object.keys(out).length);}
void main();
