import type { AppBackupV1 } from "@/types";

export interface SyncStatus {
  mode: "local-only" | "remote";
  configured: boolean;
  lastSyncedAt: string | null;
}

/**
 * Pluggable synchronization boundary.
 * Oremus runs 100% standalone offline via `LocalOnlySyncRepository` with zero
 * backend credentials; optional remote adapters implement this interface.
 */
export interface SyncRepository {
  isRemoteConfigured(): boolean;
  getStatus(): Promise<SyncStatus>;
  pushSnapshot(snapshot: AppBackupV1): Promise<{ syncedAt: string }>;
  pullSnapshot(): Promise<AppBackupV1 | null>;
}

/** Default zero-dependency local-only repository. */
export class LocalOnlySyncRepository implements SyncRepository {
  isRemoteConfigured(): boolean {
    return false;
  }

  async getStatus(): Promise<SyncStatus> {
    return {
      mode: "local-only",
      configured: false,
      lastSyncedAt: null,
    };
  }

  async pushSnapshot(snapshot: AppBackupV1): Promise<{ syncedAt: string }> {
    return { syncedAt: snapshot.exportedAt };
  }

  async pullSnapshot(): Promise<AppBackupV1 | null> {
    return null;
  }
}

export const defaultSyncRepository: SyncRepository =
  new LocalOnlySyncRepository();

/**
 * Optional Supabase adapter. Zero keys are required to build or run Oremus:
 * it activates only when NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_ANON_KEY are provided by the deployer, and talks to
 * the `oremus_snapshots` table (see supabase/migrations) protected by RLS.
 */
export class SupabaseSyncRepository implements SyncRepository {
  constructor(
    private url: string,
    private anonKey: string,
    private accessToken: string,
  ) {}

  isRemoteConfigured(): boolean {
    return Boolean(this.url && this.anonKey && this.accessToken);
  }

  async getStatus(): Promise<SyncStatus> {
    return {
      mode: "remote",
      configured: this.isRemoteConfigured(),
      lastSyncedAt: null,
    };
  }

  private headers() {
    return {
      apikey: this.anonKey,
      Authorization: `Bearer ${this.accessToken}`,
      "Content-Type": "application/json",
    };
  }

  async pushSnapshot(snapshot: AppBackupV1): Promise<{ syncedAt: string }> {
    const res = await fetch(`${this.url}/rest/v1/oremus_snapshots`, {
      method: "POST",
      headers: { ...this.headers(), Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ snapshot, updated_at: snapshot.exportedAt }),
    });
    if (!res.ok) throw new Error(`Supabase push failed: ${res.status}`);
    return { syncedAt: snapshot.exportedAt };
  }

  async pullSnapshot(): Promise<AppBackupV1 | null> {
    const res = await fetch(
      `${this.url}/rest/v1/oremus_snapshots?select=snapshot&order=updated_at.desc&limit=1`,
      { headers: this.headers() },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { snapshot: AppBackupV1 }[];
    return rows[0]?.snapshot ?? null;
  }
}

export function createSyncRepository(
  accessToken?: string,
): SyncRepository {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anonKey && accessToken) {
    return new SupabaseSyncRepository(url, anonKey, accessToken);
  }
  return defaultSyncRepository;
}
