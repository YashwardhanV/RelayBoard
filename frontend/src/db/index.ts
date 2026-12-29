import Dexie, { type EntityTable } from 'dexie';
import type { ConflictRecord, PendingMutation, SyncHistory, SyncMetadata, TaskRecord } from '../types';

class RelayBoardDatabase extends Dexie {
  tasks!: EntityTable<TaskRecord, 'id'>;
  pendingMutations!: EntityTable<PendingMutation, 'mutationId'>;
  syncMetadata!: EntityTable<SyncMetadata, 'key'>;
  conflicts!: EntityTable<ConflictRecord, 'id'>;
  syncHistory!: EntityTable<SyncHistory, 'id'>;
  constructor() {
    super('relayboard');
    this.version(1).stores({
      tasks: 'id, workspaceId, deletedAt, localState',
      pendingMutations: 'mutationId, entityId, status, createdAt',
      syncMetadata: 'key', conflicts: 'id, entityId, state, detectedAt',
      syncHistory: '++id, startedAt'
    });
  }
}
export const db = new RelayBoardDatabase();
export const tokenKey = (workspaceId: string) => `sync-token:${workspaceId}`;

