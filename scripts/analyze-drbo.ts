import { readFileSync, writeFileSync } from "node:fs";

type Starter = { versions: { DRC: { PSA: Record<string, string[]> } } };
const starter = JSON.parse(
  readFileSync("public/data/bible/starter.json", "utf8"),
) as Starter;
const drc = starter.versions.DRC.PSA;

function decode(text: string): string {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function norm(text: string): string {
  return text
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .match(/[a-z0-9]+(?:'[a-z0-9]+)*/g)
    ?.join(" ") ?? "";
}

async function fetchPsalm(id: number): Promise<Record<number, string>> {
  const url = `https://www.drbo.org/chapter/21${String(id).padStart(3, "0")}.htm`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  const html = await res.text();
  const start = html.indexOf("<td class=textarea");
  const end = html.indexOf("</td>", start);
  const body = html.slice(start, end);
  const verseRe =
    /<a class=vn href="[^"]*l=(\d+)-#x">[^<]*<\/a>([\s\S]*?)(?=<a class=vn |<\/p>|<p class=note|$)/g;
  const verses: Record<number, string> = {};
  let match: RegExpExecArray | null;
  while ((match = verseRe.exec(body))) {
    const number = Number(match[1]);
    const text = decode(match[2] ?? "");
    if (text) verses[number] = text;
  }
  return verses;
}

async function main() {
  const diffs: { p: number; v: number; starter: string; drbo: string }[] = [];
  for (let start = 1; start <= 150; start += 8) {
    const batch: Promise<void>[] = [];
    for (let p = start; p < Math.min(151, start + 8); p++) {
      batch.push(
        (async () => {
          const drbo = await fetchPsalm(p);
          const starterVerses = drc[String(p)] ?? [];
          const maxVerse = Math.max(
            starterVerses.length,
            ...Object.keys(drbo).map(Number),
          );
          for (let v = 1; v <= maxVerse; v++) {
            const a = starterVerses[v - 1] ?? "";
            const b = drbo[v] ?? "";
            if (norm(a) !== norm(b)) {
              diffs.push({ p, v, starter: a, drbo: b });
            }
          }
        })(),
      );
    }
    await Promise.all(batch);
  }

  const lines = [
    "# DRBO vs bundled DRC starter Psalm comparison",
    "",
    `- Differing verses: ${diffs.length}`,
    "",
    ...diffs.map(
      (d) =>
        `- Psalm ${d.p}:${d.v}\n  - starter: ${d.starter}\n  - DRBO: ${d.drbo}`,
    ),
    "",
  ];
  writeFileSync("docs/OFFICE_PSALTER_DRBO_COMPARISON.md", lines.join("\n"));
  console.log(`DRBO differences: ${diffs.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
