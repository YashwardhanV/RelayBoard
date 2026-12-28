import { db } from '../db';
import { enqueueResolution } from '../mutations/queue';
import type { ConflictRecord, ResolutionStrategy, TaskPayload } from '../types';

async function finish(conflict: ConflictRecord, resolution: ConflictRecord['resolution']) {
  await db.pendingMutations.delete(conflict.mutationId);
  await db.conflicts.update(conflict.id, { state: 'RESOLVED', resolution, resolvedAt: new Date().toISOString() });
}

export async function keepServer(conflict: ConflictRecord) {
  await db.transaction('rw', db.tasks, db.pendingMutations, db.conflicts, async () => {
    if (conflict.conflict.serverData) await db.tasks.put({ ...conflict.conflict.serverData, localState: 'SYNCED' });
    else await db.tasks.delete(conflict.entityId);
    await finish(conflict, 'KEEP_SERVER');
  });
}

export async function keepClient(conflict: ConflictRecord, payload: TaskPayload, resolution: ResolutionStrategy) {
  const serverVersion = conflict.conflict.serverVersion;
  if (serverVersion == null) throw new Error('Cannot overwrite a physically purged record');
  await db.transaction('rw', db.tasks, db.pendingMutations, db.conflicts, async () => {
    await finish(conflict, resolution);
    await enqueueResolution(conflict.entityId, serverVersion, payload, resolution);
    const local = await db.tasks.get(conflict.entityId);
    if (local) await db.tasks.put({ ...local, ...payload, deletedAt: null, localState: 'DIRTY' });
  });
}

