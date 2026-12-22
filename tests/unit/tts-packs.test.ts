import {describe,it,expect,vi,beforeEach} from "vitest";
import {downloadPack,readClipBytes} from "../../src/lib/tts/packs";
const store=new Map<string,Response>();
beforeEach(()=>{store.clear();(globalThis as any).caches={open:async()=>({match:async(k:string)=>store.get(k)?.clone(),put:async(k:string,r:Response)=>store.set(k,r),delete:async(k:string)=>store.delete(k),keys:async()=>[...store.keys()].map(url=>({url:"http://x"+url}))})};Object.defineProperty(globalThis,"navigator",{value:{storage:{persist:async()=>true}},configurable:true})});
async function sha(b:ArrayBuffer){const h=await crypto.subtle.digest("SHA-256",b);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("")}
describe("packs",()=>{
 it("rejects pending",async()=>{await expect(downloadPack("p",{schemaVersion:1,status:"pending_review",cacheName:"oremus-tts-v1",packs:{p:{clips:[{file:"a.mp3",sha256:"x"}]}}})).rejects.toThrow()});
 it("valid stores, bad rejects, missing null",async()=>{const buf=new TextEncoder().encode("hi").buffer;const good=await sha(buf);(globalThis as any).fetch=async()=>new Response(buf);
  await downloadPack("p",{schemaVersion:1,status:"approved",cacheName:"oremus-tts-v1",packs:{p:{clips:[{file:"a.mp3",sha256:good}]}}});expect(store.size).toBe(1);
  await expect(downloadPack("p",{schemaVersion:1,status:"approved",cacheName:"oremus-tts-v1",packs:{p:{clips:[{file:"b.mp3",sha256:"0".repeat(64)}]}}})).rejects.toThrow();expect(store.has("/audio/tts/b.mp3")).toBe(false);
  expect(await readClipBytes({file:"no.mp3",sha256:good})).toBeNull();});
});
