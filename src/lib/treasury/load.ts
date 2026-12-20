import { TreasuryPackSchema, type TreasuryPack } from "./schema";

let cache: TreasuryPack | null = null;

export async function loadTreasury(): Promise<TreasuryPack | null> {
  if (cache) return cache;
  try {
    const res = await fetch("/data/treasury/treasury-pack.json");
    const parsed = TreasuryPackSchema.safeParse(await res.json());
    if (!parsed.success) return null;
    cache = parsed.data;
    return cache;
  } catch {
    return null;
  }
}
