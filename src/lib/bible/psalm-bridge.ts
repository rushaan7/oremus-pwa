/**
 * Exact Septuagint/Vulgate ↔ Hebrew/Masoretic psalm numbering bridge.
 *
 * Splits and merges:
 *  - Vulgate Ps 9    = Hebrew Ps 9–10
 *  - Vulgate Ps 10–112 = Hebrew Ps 11–113
 *  - Vulgate Ps 113  = Hebrew Ps 114–115
 *  - Vulgate Ps 114–115 = Hebrew Ps 116
 *  - Vulgate Ps 116–145 = Hebrew Ps 117–146
 *  - Vulgate Ps 146–147 = Hebrew Ps 147
 *  - Vulgate Ps 148–150 = Hebrew Ps 148–150
 * Ps 1–8 are identical in both systems.
 */

export function vulgateToHebrew(vulgate: number): number[] {
  if (vulgate >= 1 && vulgate <= 8) return [vulgate];
  if (vulgate === 9) return [9, 10];
  if (vulgate >= 10 && vulgate <= 112) return [vulgate + 1];
  if (vulgate === 113) return [114, 115];
  if (vulgate === 114 || vulgate === 115) return [116];
  if (vulgate >= 116 && vulgate <= 145) return [vulgate + 1];
  if (vulgate === 146 || vulgate === 147) return [147];
  if (vulgate >= 148 && vulgate <= 150) return [vulgate];
  return [vulgate];
}

export function hebrewToVulgate(hebrew: number): number[] {
  if (hebrew >= 1 && hebrew <= 8) return [hebrew];
  if (hebrew === 9 || hebrew === 10) return [9];
  if (hebrew >= 11 && hebrew <= 113) return [hebrew - 1];
  if (hebrew === 114 || hebrew === 115) return [113];
  if (hebrew === 116) return [114, 115];
  if (hebrew >= 117 && hebrew <= 146) return [hebrew - 1];
  if (hebrew === 147) return [146, 147];
  if (hebrew >= 148 && hebrew <= 150) return [hebrew];
  return [hebrew];
}

export function psalmBridgeLabel(
  psalm: number,
  numbering: "vulgate" | "hebrew",
): string {
  if (numbering === "vulgate") {
    const hebrew = vulgateToHebrew(psalm);
    return hebrew.length === 1 && hebrew[0] === psalm
      ? `Ps ${psalm} · same in Hebrew numbering`
      : `Vulgate Ps ${psalm} = Hebrew Ps ${hebrew.join("–")}`;
  }
  const vulgate = hebrewToVulgate(psalm);
  return vulgate.length === 1 && vulgate[0] === psalm
    ? `Ps ${psalm} · same in Vulgate numbering`
    : `Hebrew Ps ${psalm} = Vulgate Ps ${vulgate.join("–")}`;
}

/** Deuterocanonical additions flagged in Daniel and Esther. */
export const DEUTEROCANONICAL_ADDITIONS: Record<string, string> = {
  "DAN.3":
    "Verses 24–90 (Prayer of Azariah and Song of the Three Young Men) are deuterocanonical additions present in the Greek and Vulgate Daniel.",
  "DAN.13": "Susanna — deuterocanonical chapter of Daniel.",
  "DAN.14": "Bel and the Dragon — deuterocanonical chapter of Daniel.",
  "EST.10":
    "Esther 10:4–16:24 in the Vulgate/DRC includes the Greek additions to Esther.",
};
