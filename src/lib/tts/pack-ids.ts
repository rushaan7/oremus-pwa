export const packIds = {
  rosaryCore: { en: "rosary-core-en", la: "rosary-core-la" },
  rosaryExtras: { en: "rosary-extras-en", la: "rosary-extras-la" },
  prayersEssential: { en: "prayers-essential-en", la: "prayers-essential-la" },
  confession: { en: "confession-en", la: "confession-la" },
  eucharistic: { en: "eucharistic-en", la: "eucharistic-la" },
  stations: { en: "stations-en", la: "stations-la" },
  litanies: { en: "litanies-en", la: "litanies-la" },
  rites: { en: "rites-en", la: "rites-la" },
  exorcism: { en: "exorcism-en", la: "exorcism-la" },
} as const;
export type PackId = (typeof packIds)[keyof typeof packIds][keyof (typeof packIds)[keyof typeof packIds]];
export const allPackIds: readonly PackId[] = Object.values(packIds).flatMap((p) => [p.en, p.la]);
export function isKnownPackId(id: string): id is PackId {
  return (allPackIds as readonly string[]).includes(id);
}
