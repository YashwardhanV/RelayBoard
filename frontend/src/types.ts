export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED' | 'DONE';
export type Operation = 'CREATE' | 'UPDATE' | 'DELETE';
export type MutationState = 'PENDING' | 'SYNCING' | 'CONFLICT' | 'FAILED';
export type ResolutionStrategy = 'KEEP_CLIENT' | 'MANUAL_MERGE';

export interface TaskRecord {
  id: string; workspaceId: string; title: string; description: string; status: TaskStatus;
  version: number; syncSequence: number; createdAt: string; updatedAt: string; deletedAt: string | null;
  localState?: 'SYNCED' | 'DIRTY';
}
export interface TaskPayload { workspaceId: string; title: string; description: string; status: TaskStatus }
export interface PendingMutation {
  mutationId: string; entityType: 'TASK'; entityId: string; operation: Operation; baseVersion: number | null;
  payload: TaskPayload | null; createdAt: string; status: MutationState; attemptCount: number; lastError?: string;
  nextAttemptAt?: string;
  resolution?: ResolutionStrategy;
}
export interface ServerConflict {
  type: 'UPDATE_UPDATE' | 'UPDATE_DELETE' | 'DELETE_UPDATE' | 'CREATE_COLLISION';
  clientVersion: number | null; serverVersion: number | null; clientData: TaskPayload | null;
  serverData: TaskRecord | null; message: string;
}
export interface ConflictRecord {
  id: string; mutationId: string; entityId: string; detectedAt: string; state: 'OPEN' | 'RESOLVED';
  resolution?: 'KEEP_SERVER' | ResolutionStrategy; resolvedAt?: string; conflict: ServerConflict;
}
export interface SyncMetadata { key: string; value: string }
export interface SyncHistory { id?: number; startedAt: string; finishedAt: string; pushed: number; pulled: number; conflicts: number; error?: string }
export interface MutationResult { mutationId: string; status: 'APPLIED' | 'CONFLICT' | 'REJECTED'; task: TaskRecord | null; conflict: ServerConflict | null; error: string | null }
