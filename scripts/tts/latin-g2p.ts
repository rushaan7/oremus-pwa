import lexicon from "./latin-lexicon.json";
export const KOKORO_IT_ALLOWLIST = new Set("abdefgɡiklmnoprstuvzɛɔɲʃtʃdʒkwŋgwjˈ".split(""));
const OVERRIDES:Record<string,string>={"tuque":"ˈtukwe","aliosque":"aliˈoskwe","eaque":"eˈakwe","totius": "to\u02c8tius", "eucharistiae": "euka\u02c8risti\u025b", "peccandique": "pekkandi\u02c8kwe", "genetrix": "\u02c8d\u0292enetriks", "offero": "\u02c8offero", "imperet": "\u02c8imperet", "converte": "kon\u02c8verte", "eundem": "e\u02c8undem", "propono": "pro\u02c8pono", "baptisma": "bap\u02c8tisma", "agonia": "a\u02c8\u0261onia", "ecclesiam": "ek\u02c8klesiam", "virgo": "\u02c8vir\u0261o", "virgine": "\u02c8vird\u0292ine", "adiuvante": "adju\u02c8vante", "baiulatio": "baju\u02c8latsio", "iordane": "jor\u02c8dane", "propitiationem": "propitsiatsi\u02c8onem", "crucifixio": "krut\u0283i\u02c8fiksio", "hevae": "\u02c8ev\u025b", "proelio": "\u02c8pr\u025blio", "iesum": "\u02c8jesum", "iesu": "\u02c8jesu", "eius": "\u02c8ejus", "cuius": "\u02c8kujus", "iudicare": "judi\u02c8kare", "iuste": "\u02c8juste", "eia": "\u02c8eja", "mihi": "\u02c8miki", "nihil": "\u02c8nikil"};
export function latinToIpa(input:string, accented?:string):string{
 const src=(accented||input).normalize("NFC");
 const out:string[]=[];
 for(const raw of src.split(/(\s+)/)){
  if(!raw.trim()){out.push(raw);continue}
  const word=raw.replace(/[^A-Za-zÀ-ÿæœÆŒáéíóúýǽǼ]/g,"").replace(/æ/g,"ae").replace(/Æ/g,"Ae").replace(/œ/g,"oe").replace(/Œ/g,"Oe").replace(/j/g,"i").replace(/J/g,"I");
  if(!word)continue;
  if(!accented && !(word.toLowerCase() in lexicon)) throw new Error(`unknown Latin word: ${word}`);
  const lex=(lexicon as Record<string,string>)[word.toLowerCase()];
  const effective=(!accented && lex && /[áéíóúý]/.test(lex)) ? lex : word;
  const ov=OVERRIDES[word.toLowerCase()]; if(ov){{out.push(ov);continue}} let w=effective.toLowerCase().replace(/ǽ/g,"ˈæ").replace(/á/g,"ˈa").replace(/é/g,"ˈe").replace(/í/g,"ˈi").replace(/ó/g,"ˈo").replace(/ú/g,"ˈu").replace(/ý/g,"ˈi");
  if(w==="mihi")w="miki"; if(w==="nihil")w="nikil"; if(w==="iesum")w="jesum"; if(w==="eius")w="ejus";
  w=w.replace(/y/g,"i").replace(/æ/g,"ɛ").replace(/œ/g,"ɛ").replace(/ae/g,"ɛ").replace(/oe/g,"ɛ")
   .replace(/ch/g,"k").replace(/ph/g,"f").replace(/th/g,"t").replace(/h/g,"")
   .replace(/xc(?=ˈ?[eiɛy])/g,"kʃ").replace(/sc(?=ˈ?[eiɛy])/g,"ʃ")
   .replace(/cc(?=ˈ?[eiɛy])/g,"ttʃ").replace(/c(?=ˈ?[eiɛy])/g,"tʃ").replace(/g(?=ˈ?[eiɛy])/g,"dʒ")
   .replace(/gn/g,"ɲ").replace(/(?<![stx])ti(?=ˈ?[aeiouɛ])/g,"tsi")
   .replace(/c/g,"k").replace(/x/g,"ks").replace(/ngu(?=ˈ?[aeiou])/g,"ŋgw").replace(/qu/g,"kw").replace(/z/g,"dz").replace(/^i(?=ˈ?[aeiou])/,"j").replace(/j/g,"j");
  if(!w.includes("ˈ")){const vs=[...w.matchAll(/[aeiouɛɔ]/g)];if(vs.length>=2){const i=vs[vs.length-2]!.index;w=w.slice(0,i)+"ˈ"+w.slice(i)}} out.push(w);
 }
 const ipa=out.join("");
 for(const ch of ipa.replace(/\s/g,"")) if(!KOKORO_IT_ALLOWLIST.has(ch)) throw new Error(`disallowed phoneme ${ch}`);
 return ipa;
}
