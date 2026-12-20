import assert from "node:assert";
import {
  hebrewToVulgate,
  vulgateToHebrew,
} from "../src/lib/bible/psalm-bridge";

// Identity range
for (let p = 1; p <= 8; p++) {
  assert.deepEqual(vulgateToHebrew(p), [p]);
  assert.deepEqual(hebrewToVulgate(p), [p]);
}
// Vulgate 9 = Hebrew 9–10
assert.deepEqual(vulgateToHebrew(9), [9, 10]);
assert.deepEqual(hebrewToVulgate(9), [9]);
assert.deepEqual(hebrewToVulgate(10), [9]);
// Vulgate 10–112 = Hebrew 11–113
assert.deepEqual(vulgateToHebrew(10), [11]);
assert.deepEqual(vulgateToHebrew(50), [51]);
assert.deepEqual(vulgateToHebrew(112), [113]);
assert.deepEqual(hebrewToVulgate(51), [50]);
assert.deepEqual(hebrewToVulgate(113), [112]);
// Vulgate 113 = Hebrew 114–115
assert.deepEqual(vulgateToHebrew(113), [114, 115]);
assert.deepEqual(hebrewToVulgate(114), [113]);
assert.deepEqual(hebrewToVulgate(115), [113]);
// Vulgate 114–115 = Hebrew 116
assert.deepEqual(vulgateToHebrew(114), [116]);
assert.deepEqual(vulgateToHebrew(115), [116]);
assert.deepEqual(hebrewToVulgate(116), [114, 115]);
// Vulgate 116–145 = Hebrew 117–146
assert.deepEqual(vulgateToHebrew(116), [117]);
assert.deepEqual(vulgateToHebrew(145), [146]);
assert.deepEqual(hebrewToVulgate(146), [145]);
// Vulgate 146–147 = Hebrew 147
assert.deepEqual(vulgateToHebrew(146), [147]);
assert.deepEqual(vulgateToHebrew(147), [147]);
assert.deepEqual(hebrewToVulgate(147), [146, 147]);
// Identity tail
for (let p = 148; p <= 150; p++) {
  assert.deepEqual(vulgateToHebrew(p), [p]);
  assert.deepEqual(hebrewToVulgate(p), [p]);
}
console.log("Psalm bridge unit checks: all passed.");
