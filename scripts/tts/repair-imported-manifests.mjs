import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cueKeyOf, textHashOf } from './manifest-builder.ts'; import { sanitizeSpeakable } from './sanitize.ts';

const packs = (process.env.PACKS || process.argv[2] || '').split(',').map((s) => s.trim()).filter(Boolean);
if (!packs.length) throw new Error('PACKS is required');
const treasury = JSON.parse(readFileSync('public/data/treasury/treasury-pack.json', 'utf8'));
const bad = (v) => v === null || v === undefined || (typeof v === 'string' && (v.includes('undefined') || v === 'null' || v === ''));
let totalRepaired = 0;

for (const pack of packs) {
  const path = `src/lib/tts/manifest-${pack}.json`;
  const manifest = JSON.parse(readFileSync(path, 'utf8'));
  for (const field of ['pack', 'segment_gap_s', 'voices', 'provenance']) {
    if (bad(manifest[field])) throw new Error(`${pack}: manifest header missing ${field}`);
  }
  if (manifest.pack !== pack) throw new Error(`${pack}: manifest header pack=${manifest.pack}`);
  const occurrences = [];
  const headers = [];
  const addOccurrence = (lang, raw, id, list) => {
    const text = sanitizeSpeakable(pack === 'exorcism' ? raw.replace(/\bN\.\s*/g, '') : raw);
    if (!text) return;
    if (bad(id)) throw new Error(`${pack}: invalid occurrence id ${id}`);
    list.push({ id, lang, hash: textHashOf(text) });
  };
  const category = ({ litanies: 'litany', rites: 'rite', exorcism: 'rite' }[pack] ?? pack);
  for (const item of treasury.items ?? []) {
    if (item.category !== category || (pack === 'exorcism' && item.slug !== 'rite-major-exorcism')) continue;
    addOccurrence('en', item.titleEn, `${item.slug}-title`, headers);
    addOccurrence('la', item.titleLa, `${item.slug}-title`, headers);
    (item.sections ?? []).forEach((section, si) => {
      addOccurrence('en', section.titleEn, `${item.slug}-s${si}-heading`, headers);
      addOccurrence('la', section.titleLa, `${item.slug}-s${si}-heading`, headers);
      const variants = section.variants
        ? [['male', section.variants.male], ['female', section.variants.female]]
        : [['', section.lines]];
      for (const [gender, lines] of variants) {
        const suffix = gender ? `-${gender}` : '';
        (lines?.la ?? []).forEach((line, li) => {
          addOccurrence('la', line, `${item.slug}-s${si}-l${li}${suffix}`, occurrences);
        });
        (lines?.en ?? []).forEach((line, li) => {
          addOccurrence('en', line, `${item.slug}-s${si}-l${li}${suffix}`, occurrences);
        });
      }
    });
  }
  const occByKey = new Map();
  for (const occ of occurrences) {
    const key = `${occ.lang}:${occ.hash}`;
    if (!occByKey.has(key)) occByKey.set(key, []);
    occByKey.get(key).push(occ);
  }
  const reused = manifest.reused ?? [];
  const reusedByKey = new Map();
  for (const entry of reused) {
    const key = `${entry.lang}:${entry.textHash}`;
    if (!reusedByKey.has(key)) reusedByKey.set(key, []);
    reusedByKey.get(key).push(entry);
  }
  let repaired = 0;
  for (const [key, entries] of reusedByKey) {
    const occs = occByKey.get(key) ?? [];
    if (pack === 'exorcism') {
      const occurrenceIds = new Set(occs.flatMap((occ) => [occ.id, occ.id.replace(/-(?:male|female)$/, '')]));
      const baseIds = new Set(entries.map((entry) => {
        if (bad(entry.unitId)) throw new Error(`${pack}: reused entry missing unitId for ${key}`);
        return entry.unitId.replace(/-(?:male|female)$/, '');
      }));
      if (baseIds.size > occs.length) throw new Error(`${pack}: reused ${key} base occurrence count ${baseIds.size} exceeds occurrences ${occs.length}`);
      for (const entry of entries) {
        const baseId = entry.unitId.replace(/-(?:male|female)$/, '');
        if (!occurrenceIds.has(baseId)) throw new Error(`${pack}: reused ${entry.unitId} has no matching ${key} treasury occurrence`);
        const cue = cueKeyOf(pack, entry.unitId, entry.lang, [entry.textHash]);
        if (entry.cue !== cue) throw new Error(`${pack}: reused ${entry.unitId} cue ${entry.cue} != ${cue}`);
      }
      continue;
    }
    if (entries.length > occs.length) throw new Error(`${pack}: reused ${key} count ${entries.length} exceeds occurrences ${occs.length}`);
    const assigned = occs.slice(occs.length - entries.length);
    entries.forEach((entry, i) => {
      const occ = assigned[i];
      const cue = cueKeyOf(pack, occ.id, occ.lang, [occ.hash]);
      if (entry.unitId !== occ.id || entry.cue !== cue) repaired += 1;
      entry.unitId = occ.id;
      entry.cue = cue;
    });
  }
  totalRepaired += repaired;
  const clips = Object.entries(manifest.clips ?? {}).map(([id, c]) => ({ id, ...c }));
  let undefinedNull = 0;
  for (const clip of clips) for (const f of ['id', 'file', 'sha256', 'lang', 'textHash']) if (bad(clip[f])) undefinedNull += 1;
  for (const entry of reused) for (const f of ['unitId', 'cue', 'lang', 'textHash', 'clipId']) if (bad(entry[f])) { undefinedNull++; console.error('bad reused', pack, f, JSON.stringify(entry)); }
  if (undefinedNull) throw new Error(`${pack}: ${undefinedNull} undefined/null fields after repair`);
  const cues = new Set();
  const unitLangs = new Set();
  const clipSha = new Map();
  let collisions = 0;
  for (const entry of reused) {
    if (cues.has(entry.cue)) collisions += 1;
    cues.add(entry.cue);
    const unitLang = `${entry.unitId}:${entry.lang}`;
    if (unitLangs.has(unitLang)) collisions += 1;
    unitLangs.add(unitLang);
  }
  for (const clip of clips) {
    if (clipSha.has(clip.id) && clipSha.get(clip.id) !== clip.sha256) collisions += 1;
    clipSha.set(clip.id, clip.sha256);
  }
  if (collisions) throw new Error(`${pack}: ${collisions} collisions after repair`);
  const clipHashes = new Set([...clips, ...reused].map((c) => `${c.lang}:${c.textHash}`));
  const headersResolved = headers.filter((h) => clipHashes.has(`${h.lang}:${h.hash}`)).length;
  writeFileSync(path, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`${pack}: clips=${clips.length} reused=${reused.length} repaired=${repaired} occurrences=${occurrences.length} headers=${headersResolved}/${headers.length} undefinedNull=0 collisions=0`);
}

const shippedPaths = ['src/lib/tts/manifest.json', 'src/lib/tts/manifest-essential.json', 'src/lib/tts/manifest-extras.json'];
let shipped = 0;
let shippedChanged = 0; const seenShipped = new Set();
const collect = (manifest) => {
  const out = [];
  for (const pack of Object.values(manifest.packs ?? {})) out.push(...Object.entries(pack.clips ?? {}).map(([id, c]) => ({ id, ...c })));
  return out;
};
for (const path of shippedPaths) {
  const current = collect(JSON.parse(readFileSync(path, 'utf8')));
  let head = [];
  try { head = collect(JSON.parse(execSync(`git show HEAD:${path}`, { encoding: 'utf8' }))); } catch { head = []; }
  const headById = new Map(head.map((c) => [c.id, c.sha256]));
  for (const clip of current) {
    if (seenShipped.has(clip.id)) continue; seenShipped.add(clip.id); shipped += 1;
    if (headById.get(clip.id) !== clip.sha256) shippedChanged += 1;
  }
}
console.log(`shipped clips=${shipped} shaChanged=${shippedChanged} totalRepaired=${totalRepaired}`);
if (shipped !== 304) throw new Error(`shipped clip count ${shipped} != 304`);
if (shippedChanged) throw new Error(`${shippedChanged} shipped clip sha256 changed`);
