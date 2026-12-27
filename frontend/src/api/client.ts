import type { MutationResult, PendingMutation, TaskRecord } from '../types';

const baseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api';
export interface Credentials { username: string; password: string }
export interface PullResponse { tasks: TaskRecord[]; nextSyncToken: number; hasMore: boolean }

async function request<T>(path: string, credentials: Credentials, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  headers.set('Authorization', `Basic ${btoa(`${credentials.username}:${credentials.password}`)}`);
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    signal: AbortSignal.timeout(8_000)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export function pushMutations(clientId: string, mutations: PendingMutation[], credentials: Credentials) {
  return request<{ results: MutationResult[] }>('/sync/push', credentials, {
    method: 'POST', body: JSON.stringify({ clientId, mutations: mutations.map(({ status: _s, attemptCount: _a, lastError: _e, nextAttemptAt: _n, ...wire }) => wire) })
  });
}
export function pullChanges(workspaceId: string, token: number, credentials: Credentials) {
  return request<PullResponse>(`/sync/pull?workspaceId=${encodeURIComponent(workspaceId)}&sinceToken=${token}`, credentials);
}
