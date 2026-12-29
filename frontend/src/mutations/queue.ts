import { db } from '../db';
import type { PendingMutation, ResolutionStrategy, TaskPayload, TaskRecord } from '../types';

const now = () => new Date().toISOString();
const payloadOf = (task: TaskRecord): TaskPayload => ({ workspaceId: task.workspaceId, title: task.title, description: task.description, status: task.status });

export async function createTask(workspaceId: string, title: string): Promise<void> {
  const id = crypto.randomUUID();
  const createdAt = now();
  const task: TaskRecord = { id, workspaceId, title, description: '', status: 'TODO', version: 0, syncSequence: 0, createdAt, updatedAt: createdAt, deletedAt: null, localState: 'DIRTY' };
  const mutation: PendingMutation = { mutationId: crypto.randomUUID(), entityType: 'TASK', entityId: id, operation: 'CREATE', baseVersion: null, payload: payloadOf(task), createdAt, status: 'PENDING', attemptCount: 0 };
  await db.transaction('rw', db.tasks, db.pendingMutations, async () => { await db.tasks.add(task); await db.pendingMutations.add(mutation); });
}

export async function updateTask(task: TaskRecord, patch: Partial<TaskPayload>): Promise<void> {
  await db.transaction('rw', db.tasks, db.pendingMutations, async () => {
    const queued = await db.pendingMutations.where('entityId').equals(task.id).toArray();
    if (queued.some(m => m.status === 'CONFLICT')) return;
    const current = await db.tasks.get(task.id) ?? task;
    const updated: TaskRecord = { ...current, ...patch, updatedAt: now(), localState: 'DIRTY' };
    await db.tasks.put(updated);
    const existing = queued.find(m => m.status !== 'CONFLICT');
    if (existing && (existing.operation === 'CREATE' || existing.operation === 'UPDATE')) {
      await db.pendingMutations.update(existing.mutationId, { payload: payloadOf(updated), status: 'PENDING', attemptCount: 0, nextAttemptAt: undefined, lastError: undefined });
    } else {
      await db.pendingMutations.add({ mutationId: crypto.randomUUID(), entityType: 'TASK', entityId: task.id, operation: 'UPDATE', baseVersion: task.version, payload: payloadOf(updated), createdAt: now(), status: 'PENDING', attemptCount: 0 });
    }
  });
}

export async function deleteTask(task: TaskRecord): Promise<void> {
  await db.transaction('rw', db.tasks, db.pendingMutations, async () => {
    const queued = await db.pendingMutations.where('entityId').equals(task.id).toArray();
    if (queued.some(m => m.status === 'CONFLICT')) return;
    const existing = queued.find(m => m.status !== 'CONFLICT');
    if (existing?.operation === 'CREATE') { await db.pendingMutations.delete(existing.mutationId); await db.tasks.delete(task.id); return; }
    await db.tasks.put({ ...task, deletedAt: now(), localState: 'DIRTY' });
    if (existing) await db.pendingMutations.update(existing.mutationId, { operation: 'DELETE', payload: null, status: 'PENDING', attemptCount: 0, nextAttemptAt: undefined, lastError: undefined });
    else await db.pendingMutations.add({ mutationId: crypto.randomUUID(), entityType: 'TASK', entityId: task.id, operation: 'DELETE', baseVersion: task.version, payload: null, createdAt: now(), status: 'PENDING', attemptCount: 0 });
  });
}

export async function enqueueResolution(entityId: string, serverVersion: number, payload: TaskPayload, resolution: ResolutionStrategy) {
  await db.pendingMutations.add({ mutationId: crypto.randomUUID(), entityType: 'TASK', entityId, operation: 'UPDATE', baseVersion: serverVersion, payload, createdAt: now(), status: 'PENDING', attemptCount: 0, resolution });
}
