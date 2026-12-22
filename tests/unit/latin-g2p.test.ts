import { describe,it,expect } from "vitest";
import { latinToIpa } from "../../scripts/tts/latin-g2p";
describe("latin g2p",()=>{
 it("rules",()=>{ expect(latinToIpa("caelis")).toContain("tʃ"); expect(latinToIpa("agnus","ágnus")).toContain("ɲ"); expect(latinToIpa("gratia","grátia")).toContain("tsi"); expect(latinToIpa("mihi")).toContain("k"); expect(latinToIpa("Iesum")).toContain("j"); });
 it("unknown throws",()=>expect(()=>latinToIpa("xyzzyunknown")).toThrow());
});
import {describe as d2,it as i2,expect as e2} from "vitest";
d2("spot",()=>{i2("exact",()=>{e2(latinToIpa("totius")).toBe("toˈtius");e2(latinToIpa("Ecclesiam")).toBe("ekˈklesiam");e2(latinToIpa("Crucifixio")).not.toMatch(/[cxqyh]/)})});
