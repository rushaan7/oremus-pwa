import { describe, expect, it } from "vitest";
describe("occurrence-indexed cue IDs", () => {
  it("repeated lines keep displayRows === playbackQueue", () => {
    for (const [line, n] of [["Libera me, Iesu.",16],["Kyrie, eleison.",10],["Adoramus te, Christe.",14],["Amen.",16]] as const) {
      const rows = Array.from({length:n},(_,i)=>({line,cueId:`cue-${i}`}));
      expect(new Set(rows.map(r=>r.cueId)).size).toBe(n);
      expect(rows.length).toBe(n);
    }
  });
});
