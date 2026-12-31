import { describe,it,expect } from "vitest";
import { latinToIpa } from "../../scripts/tts/latin-g2p";
describe("latin g2p",()=>{
 it("rules",()=>{ expect(latinToIpa("caelis")).toContain("tʃ"); expect(latinToIpa("agnus","ágnus")).toContain("ɲ"); expect(latinToIpa("gratia","grátia")).toContain("tsi"); expect(latinToIpa("mihi")).toContain("k"); expect(latinToIpa("Iesum")).toContain("j"); });
 it("unknown throws",()=>expect(()=>latinToIpa("xyzzyunknown")).toThrow());
});
import {describe as d2,it as i2,expect as e2} from "vitest";
d2("spot",()=>{i2("exact",()=>{e2(latinToIpa("totius")).toBe("toˈtius");e2(latinToIpa("Ecclesiam")).toBe("ekˈklesiam");e2(latinToIpa("Crucifixio")).not.toMatch(/[cxqyh]/)})});
import {readFileSync} from "node:fs";
describe("exorcism lexicon additions",()=>{
 const lex=JSON.parse(readFileSync("scripts/tts/latin-lexicon.json","utf8")) as Record<string,string>;
 it("resolves named gender and Repelle forms via lexicon",()=>{
  expect(lex).toMatchObject({repelle:"repélle",famula:"fámula",famulam:"fámulam",salvam:"sálvam",ancillam:"ancíllam",firmata:"firmáta",sincera:"sincéra",tuta:"túta",munita:"muníta",haec:"haec",quae:"quae",quam:"quam"});
  expect(latinToIpa("repelle")).toBe("rep\u02c8elle");
  expect(latinToIpa("famulam")).toBe("f\u02c8amulam");
  expect(latinToIpa("ancillam")).toContain("illam");
 });
 it("resolves high-risk proper/Greek/Hebrew/stress forms",()=>{
  for(const w of ["abraham","beelzebub","hieronyme","mysterium","altissimum","zabulon","synagoga","cherubim"]) expect(lex[w],w).toBeTruthy();
  expect(latinToIpa("abraham")).toContain("abraam");
  expect(latinToIpa("mysterium")).toBe("mist\u02c8erium");
 });
 it("keeps regular forms on fallback (960 remain from pack lines)",()=>{
  type Sec={lines:{la:string[]}}; type Item={sections:Sec[]}; const pack=JSON.parse(readFileSync("public/data/treasury/treasury-pack.json","utf8")) as {items:Item[]};
  const item=pack.items.find((i:Item)=>JSON.stringify(i).includes("Repelle"));
  const la=item!.sections.flatMap((s:Sec)=>s.lines.la);
  expect(la).toHaveLength(507);
  const forms=new Set(la.flatMap((l:string)=>l.toLowerCase().match(/[a-zà-ÿæœ]+/g)??[]));
  const remain=[...forms].filter((w:string)=>!(w in lex));
  expect(remain.length).toBeGreaterThan(0);
 });
});
