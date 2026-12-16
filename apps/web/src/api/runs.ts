import { apiFetch } from './client';
import type { RunRecord } from '@/types';

/* =========================================================================
   Synced saved runs (revision 11).

   The browser stays the working copy — IndexedDB — and the account holds a
   second copy. These are the three calls that mirror it; the merge policy
   lives in lib/runSync.ts so this file stays a thin client like auth.ts.
   ========================================================================= */

export type RemoteRun = {
  runId: string;
  record: RunRecord;
  updatedAt?: string;
};

export async function fetchRemoteRuns(): Promise<RemoteRun[]> {
  const result = await apiFetch<{ items: RemoteRun[] }>('/runs');
  return result.items;
}

export async function putRemoteRun(record: RunRecord): Promise<RemoteRun> {
  return apiFetch<RemoteRun>(`/runs/${encodeURIComponent(record.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ record }),
  });
}

export async function deleteRemoteRun(runId: string): Promise<void> {
  await apiFetch<void>(`/runs/${encodeURIComponent(runId)}`, { method: 'DELETE' });
}
