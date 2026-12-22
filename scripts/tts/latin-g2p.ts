import lexicon from "./latin-lexicon.json";
export const KOKORO_IT_ALLOWLIST = new Set("abdefiklmnoprstuvzɛɔɲʃtʃdʒkwŋgwjˈ".split(""));
export function latinToIpa(input:string, accented?:string):string{
 const src=(accented||input).normalize("NFC");
 const out:string[]=[];
 for(const raw of src.split(/(\s+)/)){
  if(!raw.trim()){out.push(raw);continue}
  const word=raw.replace(/[^A-Za-zÀ-ÿæœÆŒáéíóúý]/g,"");
  if(!word)continue;
  if(!accented && !(word.toLowerCase() in lexicon)) throw new Error(`unknown Latin word: ${word}`);
  let w=word.toLowerCase().replace(/á/g,"ˈa").replace(/é/g,"ˈe").replace(/í/g,"ˈi").replace(/ó/g,"ˈo").replace(/ú/g,"ˈu");
  if(w==="mihi")w="miki"; if(w==="nihil")w="nikil"; if(w==="iesum")w="jesum"; if(w==="eius")w="ejus";
  w=w.replace(/y/g,"i").replace(/æ/g,"ɛ").replace(/œ/g,"ɛ").replace(/ae/g,"ɛ").replace(/oe/g,"ɛ")
   .replace(/ch/g,"k").replace(/ph/g,"f").replace(/th/g,"t").replace(/h/g,"")
   .replace(/xc(?=[eiɛy])/g,"kʃ").replace(/sc(?=[eiɛy])/g,"ʃ")
   .replace(/cc(?=[eiɛy])/g,"ttʃ").replace(/c(?=[eiɛy])/g,"tʃ").replace(/g(?=[eiɛy])/g,"dʒ")
   .replace(/gn/g,"ɲ").replace(/(?<![stx])ti(?=[aeiouɛ])/g,"tsi")
   .replace(/ngu(?=[aeiou])/g,"ŋgw").replace(/qu/g,"kw").replace(/z/g,"dz").replace(/^i(?=[aeiou])/,"j").replace(/j/g,"j");
  out.push(w);
 }
 const ipa=out.join("");
 for(const ch of ipa.replace(/\s/g,"")) if(!KOKORO_IT_ALLOWLIST.has(ch) && !"cgx".includes(ch)) throw new Error(`disallowed phoneme ${ch}`);
 return ipa;
}
