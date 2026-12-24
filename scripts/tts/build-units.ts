import { createHash } from "node:crypto"; import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { latinToIpa } from "./latin-g2p";
type Unit={id:string;lang:string;text:string;hash:string;ipa?:string};
type PrayerLine={en:string;la:string;laAccented?:string};
type CorePrayers={prayers?:Record<string,{id:string;lines?:PrayerLine[]}>};
type LocalizedText={en?:string;la?:string};
type Mystery={id:string;title?:LocalizedText;name?:LocalizedText};
type Rosary={sets?:Record<string,{mysteries?:Mystery[]}>};
const units=new Map<string,Unit>(); const stress:string[]=[];
function add(id:string,lang:string,text:string,accented?:string){ if(!text) return; const hash=createHash("sha256").update(text).digest("hex"); const key=`${lang}:${hash}`; if(!units.has(key)) units.set(key,{id,lang,text,hash,ipa:lang==="la"?latinToIpa(text,accented):undefined}); if(lang==="la"&&!accented) stress.push(text); }
const core=JSON.parse(readFileSync("public/data/starter/core-prayers.json","utf8")) as CorePrayers;
for(const p of Object.values(core.prayers??{})){ const lines=p.lines; if(lines){ lines.forEach((l,i)=>{add(`${p.id}:en:${i}`,"en",l.en);add(`${p.id}:la:${i}`,"la",l.la,l.laAccented)}); } }
const ros=JSON.parse(readFileSync("public/data/starter/rosary.json","utf8")) as Rosary;
for(const set of Object.values(ros.sets??{})) for(const m of set.mysteries??[]){ add(`mystery:${m.id}:en`,"en",m.title?.en??m.name?.en??""); add(`mystery:${m.id}:la`,"la",m.title?.la??m.name?.la??""); }
mkdirSync("scripts/tts/.out",{recursive:true});
const arr=[...units.values()]; writeFileSync("scripts/tts/.out/units.json",JSON.stringify(arr,null,1));
writeFileSync("scripts/tts/.out/stress-review.txt",[...new Set(stress)].join("\n"));
console.log(`EN ${arr.filter(u=>u.lang==="en").length} LA ${arr.filter(u=>u.lang==="la").length} missingIPA ${arr.filter(u=>u.lang==="la"&&!u.ipa).length} stress ${new Set(stress).size}`);
