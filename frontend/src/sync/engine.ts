import { pullChanges, pushMutations, type Credentials } from '../api/client';
import { db, tokenKey } from '../db';
import { retryDelayMs } from './retry';
import type { ConflictRecord, MutationResult, PendingMutation, SyncHistory, TaskRecord } from '../types';

export type SyncStatus = 'ONLINE' | 'OFFLINE' | 'SYNCING' | 'ERROR';
type Listener = (status: SyncStatus) => void;
const listeners = new Set<Listener>();
let status: SyncStatus = navigator.onLine ? 'ONLINE' : 'OFFLINE';
let active: Promise<void> | null = null;

function setStatus(next: SyncStatus) { status = next; listeners.forEach(listener => listener(next)); }
export function getSyncStatus() { return status; }
export function subscribeSyncStatus(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function isSimulatedOffline() { return localStorage.getItem('relayboard:offline') === 'true'; }
export function setSimulatedOffline(value: boolean) { localStorage.setItem('relayboard:offline', String(value)); setStatus(value ? 'OFFLINE' : (navigator.onLine ? 'ONLINE' : 'OFFLINE')); }

async function clientId(): Promise<string> {
  const existing = await db.syncMetadata.get('client-id');
  if (existing) return existing.value;
  const value = crypto.randomUUID(); await db.syncMetadata.put({ key: 'client-id', value }); return value;
}

export function syncNow(workspaceId: string, credentials: Credentials): Promise<void> {
  if (active) return active;
  active = runSync(workspaceId, credentials).finally(() => { active = null; });
  return active;
}

async function runSync(workspaceId: string, credentials: Credentials): Promise<void> {
  if (!navigator.onLine || isSimulatedOffline()) { setStatus('OFFLINE'); return; }
  const startedAt = new Date().toISOString();
  let pushed = 0, pulled = 0, conflicts = 0, error: string | undefined;
  setStatus('SYNCING');
  try {
    const id = await clientId();
    const currentTime = Date.now();
    const queue = (await db.pendingMutations.where('status').equals('PENDING').sortBy('createdAt'))
      .filter(m => !m.nextAttemptAt || Date.parse(m.nextAttemptAt) <= currentTime).slice(0, 50);
    if (queue.length) {
      await db.pendingMutations.bulkUpdate(queue.map(m => ({ key: m.mutationId, changes: { status: 'SYNCING' as const } })));
      const response = await pushMutations(id, queue, credentials);
      for (const result of response.results) {
        const original = queue.find(m => m.mutationId === result.mutationId);
        if (!original) continue;
        const outcome = await applyPushResult(original, result);
        pushed += outcome.pushed; conflicts += outcome.conflicts;
      }
    }

    let token = Number((await db.syncMetadata.get(tokenKey(workspaceId)))?.value ?? '0');
    let hasMore: boolean;
    do {
      const page = await pullChanges(workspaceId, token, credentials);
      await db.transaction('rw', db.tasks, db.pendingMutations, db.syncMetadata, async () => {
        for (const remote of page.tasks) {
          const pending = await db.pendingMutations.where('entityId').equals(remote.id).first();
          if (!pending) await db.tasks.put({ ...remote, localState: 'SYNCED' });
        }
        await db.syncMetadata.put({ key: tokenKey(workspaceId), value: String(page.nextSyncToken) });
      });
      pulled += page.tasks.length; token = page.nextSyncToken; hasMore = page.hasMore;
    } while (hasMore);
    setStatus('ONLINE');
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'Unknown sync failure';
    await resetInFlight(error);
    setStatus(navigator.onLine && !isSimulatedOffline() ? 'ERROR' : 'OFFLINE');
  } finally {
    const history: SyncHistory = { startedAt, finishedAt: new Date().toISOString(), pushed, pulled, conflicts, error };
    await db.syncHistory.add(history);
  }
}

async function applyPushResult(mutation: PendingMutation, result: MutationResult) {
  if (result.status === 'APPLIED') {
    await db.transaction('rw', db.tasks, db.pendingMutations, async () => {
      await db.pendingMutations.delete(mutation.mutationId);
      if (result.task) await db.tasks.put({ ...result.task, localState: 'SYNCED' });
      else if (mutation.operation === 'DELETE') await db.tasks.delete(mutation.entityId);
    });
    return { pushed: 1, conflicts: 0 };
  }
  if (result.status === 'CONFLICT' && result.conflict) {
    const record: ConflictRecord = { id: crypto.randomUUID(), mutationId: mutation.mutationId, entityId: mutation.entityId, detectedAt: new Date().toISOString(), state: 'OPEN', conflict: result.conflict };
    await db.transaction('rw', db.pendingMutations, db.conflicts, async () => {
      await db.pendingMutations.update(mutation.mutationId, { status: 'CONFLICT' });
      await db.conflicts.add(record);
    });
    return { pushed: 0, conflicts: 1 };
  }
  await db.pendingMutations.update(mutation.mutationId, { status: 'FAILED', attemptCount: mutation.attemptCount + 1, lastError: result.error ?? 'Rejected by server' });
  return { pushed: 0, conflicts: 0 };
}

async function resetInFlight(message: string) {
  const syncing = await db.pendingMutations.where('status').equals('SYNCING').toArray();
  for (const mutation of syncing) {
    const attemptCount = mutation.attemptCount + 1;
    const delay = retryDelayMs(attemptCount);
    await db.pendingMutations.update(mutation.mutationId, {
      status: attemptCount >= 5 ? 'FAILED' : 'PENDING', attemptCount,
      nextAttemptAt: new Date(Date.now() + delay).toISOString(),
      lastError: attemptCount >= 5 ? `${message}; retry limit reached` : `${message}; retry in ${delay}ms`
    });
  }
}

window.addEventListener('online', () => { if (!isSimulatedOffline()) setStatus('ONLINE'); });
window.addEventListener('offline', () => setStatus('OFFLINE'));
