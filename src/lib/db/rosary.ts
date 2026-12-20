import type {
  ChapletId,
  PersonalIntention,
  RosaryLogEntry,
  RosaryMode,
  RosaryMysterySetId,
  RosarySession,
} from "@/types";
import { getDb, isIndexedDbAvailable } from "./schema";

function createLocalId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/** Fetch the most recent unfinished Rosary/Chaplet session, if any. */
export async function getLatestActiveRosarySession(): Promise<RosarySession | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = getDb();
  const rows = await db.rosarySessions
    .orderBy("updatedAt")
    .reverse()
    .toArray();
  return rows.find((row) => !row.completed) ?? null;
}

/** Persist or update an in-progress Rosary/Chaplet session. */
export async function saveRosarySession(
  session: RosarySession,
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  await db.rosarySessions.put(session);
}

/** Mark an active session completed when the user finishes the chaplet. */
export async function markRosarySessionCompleted(
  sessionId: string,
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  await db.rosarySessions.update(sessionId, {
    completed: true,
    updatedAt: new Date().toISOString(),
  });
}

/** Discard any unfinished sessions (when starting fresh or dismissing Resume). */
export async function discardActiveRosarySessions(): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  const rows = await db.rosarySessions.toArray();
  const activeIds = rows.filter((row) => !row.completed).map((row) => row.id);
  if (activeIds.length > 0) {
    await db.rosarySessions.bulkDelete(activeIds);
  }
}

export function createNewRosarySessionId(): string {
  return createLocalId("session");
}

/** Record a completed chaplet entry into `rosaryLogs`. */
export async function logRosaryCompletion(input: {
  chapletId: ChapletId | string;
  mysterySet: RosaryMysterySetId;
  mode: RosaryMode;
  durationSeconds: number;
  intentionText?: string;
}): Promise<RosaryLogEntry | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = getDb();
  const entry: RosaryLogEntry = {
    id: createLocalId("log"),
    chapletId: input.chapletId,
    mysterySet: input.mysterySet,
    mode: input.mode,
    completedAt: new Date().toISOString(),
    durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
    intentionText: input.intentionText?.trim() || undefined,
  };
  await db.rosaryLogs.put(entry);
  return entry;
}

/** Retrieve all completed Rosary/Chaplet logs sorted newest first. */
export async function getRosaryLogs(): Promise<RosaryLogEntry[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = getDb();
  return db.rosaryLogs.orderBy("completedAt").reverse().toArray();
}

/** Delete an individual completion log entry. */
export async function deleteRosaryLog(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  await db.rosaryLogs.delete(id);
}

/** Retrieve all personal prayer intentions sorted newest first. */
export async function getIntentions(): Promise<PersonalIntention[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = getDb();
  return db.intentions.orderBy("createdAt").reverse().toArray();
}

/** Create a new private local-only prayer intention. */
export async function createIntention(input: {
  title: string;
  notes?: string;
}): Promise<PersonalIntention> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Intention title cannot be empty.");
  }
  const record: PersonalIntention = {
    id: createLocalId("intention"),
    title,
    notes: input.notes?.trim() || undefined,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  if (isIndexedDbAvailable()) {
    const db = getDb();
    await db.intentions.put(record);
  }
  return record;
}

/** Update an existing personal intention's text or status. */
export async function updateIntention(
  id: string,
  patch: {
    title?: string;
    notes?: string;
    status?: "pending" | "answered";
  },
): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  const updates: Partial<PersonalIntention> = {};
  if (patch.title !== undefined) {
    const trimmed = patch.title.trim();
    if (!trimmed) {
      throw new Error("Intention title cannot be empty.");
    }
    updates.title = trimmed;
  }
  if (patch.notes !== undefined) {
    updates.notes = patch.notes.trim() || undefined;
  }
  if (patch.status !== undefined) {
    updates.status = patch.status;
    updates.answeredAt =
      patch.status === "answered" ? new Date().toISOString() : undefined;
  }
  await db.intentions.update(id, updates);
}

/** Toggle a personal intention between `pending` and `answered`. */
export async function toggleIntentionStatus(
  id: string,
): Promise<PersonalIntention | null> {
  if (!isIndexedDbAvailable()) return null;
  const db = getDb();
  const existing = await db.intentions.get(id);
  if (!existing) return null;
  const nextStatus = existing.status === "pending" ? "answered" : "pending";
  const answeredAt =
    nextStatus === "answered" ? new Date().toISOString() : undefined;
  await db.intentions.update(id, { status: nextStatus, answeredAt });
  return { ...existing, status: nextStatus, answeredAt };
}

/** Permanently remove a personal intention from local storage. */
export async function deleteIntention(id: string): Promise<void> {
  if (!isIndexedDbAvailable()) return;
  const db = getDb();
  await db.intentions.delete(id);
}
