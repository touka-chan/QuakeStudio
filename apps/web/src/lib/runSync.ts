import { deleteRemoteRun, fetchRemoteRuns, putRemoteRun } from '@/api/runs';
import { ApiError } from '@/api/client';
import { isBackendEnabled } from '@/api/config';
import { EXPORT_FORMAT, EXPORT_VERSION, parseRunJson } from '@/lib/runJson';
import type { RunStorage } from '@/storage/types';
import type { RunRecord } from '@/types';
import { useAuthStore } from '@/store/authStore';

/* =========================================================================
   Saved-run sync (revision 11).

   Runs live in IndexedDB first and are mirrored to the signed-in account.
   The merge is deliberately simple and lossless:

     • a run only on this device  → uploaded
     • a run only on the account  → downloaded
     • the same id on both sides with different content → this device wins
       (it is where the save just happened)
     • a run deleted here while signed out → remembered as a tombstone, so
       the merge deletes the account copy instead of resurrecting the run

   Nothing is ever removed from either side except by an explicit delete,
   which is why the merge can run on every dialog open without a version
   vector. When nobody is signed in (or no API is configured) every
   function here is a no-op and behaviour is exactly the old local-only one.
   ========================================================================= */

const TOMBSTONE_KEY = 'quakestudio.deletedRunIds.v1';
const MAX_TOMBSTONES = 500;

export type SyncResult = { uploaded: number; downloaded: number; removed: number };

function signedInUserId(): string | null {
  return useAuthStore.getState().user?.email ?? null;
}

export function syncAvailable(): boolean {
  return isBackendEnabled() && signedInUserId() !== null;
}

function readTombstones(): string[] {
  try {
    const raw = localStorage.getItem(TOMBSTONE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function writeTombstones(ids: string[]): void {
  try {
    localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(ids.slice(-MAX_TOMBSTONES)));
  } catch {
    // A tombstone that cannot be stored only risks resurrecting a run the
    // user deleted while signed out — annoying, never destructive.
  }
}

function addTombstone(id: string): void {
  const ids = readTombstones().filter((v) => v !== id);
  ids.push(id);
  writeTombstones(ids);
}

function clearTombstone(id: string): void {
  writeTombstones(readTombstones().filter((v) => v !== id));
}

/** Validate a record that arrived from the server through the same schemas
 *  an imported file passes, so a synced run gets the legacy-site migration
 *  and every other boundary rule for free. Returns null when invalid. */
function validateRemoteRecord(record: unknown): RunRecord | null {
  try {
    const bundle = {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      appVersion: '0.0.0',
      runs: [record],
    };
    const [validated] = parseRunJson(JSON.stringify(bundle));
    return validated ?? null;
  } catch {
    return null;
  }
}

/** Merge this browser's runs with the account's. Returns null when sync does
 *  not apply (signed out / no API), so callers can skip messaging about it. */
export async function syncSavedRuns(storage: RunStorage): Promise<SyncResult | null> {
  if (!syncAvailable()) return null;
  const result: SyncResult = { uploaded: 0, downloaded: 0, removed: 0 };

  let remote;
  try {
    remote = await fetchRemoteRuns();
  } catch (error) {
    // A server that predates account sync answers 404 for /runs. Treat that
    // as "sync not available" rather than an error: runs stay local, which
    // is exactly how this build behaved before accounts existed.
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
  const remoteById = new Map(remote.map((run) => [run.runId, run]));

  // Tombstones first: delete those account copies before anything is
  // downloaded, or the deleted run would come straight back down.
  const tombstones = readTombstones();
  for (const id of tombstones) {
    if (remoteById.has(id)) {
      await deleteRemoteRun(id);
      remoteById.delete(id);
      result.removed += 1;
    }
    clearTombstone(id);
  }

  const localJson = await storage.exportAll();
  const local = parseRunJson(localJson);
  const localById = new Map(local.map((record) => [record.id, record]));

  for (const record of local) {
    const remoteCopy = remoteById.get(record.id);
    if (!remoteCopy || JSON.stringify(remoteCopy.record) !== JSON.stringify(record)) {
      await putRemoteRun(record);
      result.uploaded += 1;
    }
  }

  for (const run of remote) {
    if (result.removed > 0 && tombstones.includes(run.runId)) continue;
    if (!localById.has(run.runId)) {
      const validated = validateRemoteRecord(run.record);
      if (validated) {
        await storage.saveRun(validated);
        result.downloaded += 1;
      }
    }
  }

  return result;
}

/** Push one freshly saved run to the account, when signed in. */
export async function pushRun(record: RunRecord): Promise<boolean> {
  if (!syncAvailable()) return false;
  await putRemoteRun(record);
  return true;
}

/** Delete a run everywhere it lives: here, and on the account when signed
 *  in. Offline, the tombstone makes the next sync finish the job. */
export async function removeRunEverywhere(storage: RunStorage, id: string): Promise<void> {
  await storage.deleteRun(id);
  if (!isBackendEnabled()) return;
  addTombstone(id);
  if (syncAvailable()) {
    try {
      await deleteRemoteRun(id);
      clearTombstone(id);
    } catch {
      // The local delete already happened; the tombstone makes the next
      // sync finish the remote delete (or drop it if the server predates
      // sync and answers 404).
    }
  }
}
