import { describe,it,expect } from "vitest";
import { latinToIpa } from "../../scripts/tts/latin-g2p";
describe("latin g2p",()=>{
 it("rules",()=>{ expect(latinToIpa("caelis")).toContain("tʃ"); expect(latinToIpa("agnus","ágnus")).toContain("ɲ"); expect(latinToIpa("gratia","grátia")).toContain("tsi"); expect(latinToIpa("mihi")).toContain("k"); expect(latinToIpa("Iesum")).toContain("j"); });
 it("unknown throws",()=>expect(()=>latinToIpa("xyzzyunknown")).toThrow());
});
