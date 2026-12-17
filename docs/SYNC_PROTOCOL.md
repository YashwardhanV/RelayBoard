# Sync Protocol

## Local mutation

The UI does not wait for the network. Task and mutation queue changes share one IndexedDB transaction.

```mermaid
sequenceDiagram
  actor User
  participant UI as React UI
  participant DB as IndexedDB
  participant SE as Sync engine
  User->>UI: Edit task
  UI->>DB: Put optimistic task + queue mutation
  DB-->>UI: Commit
  UI-->>User: Render immediately
  UI->>SE: Background sync when eligible
```

## Push and lost response

`POST /api/sync/push` accepts at most 100 mutations. HTTP 200 can contain mixed `APPLIED`, `CONFLICT`, and `REJECTED` results; a batch-level HTTP 409 would make partial success ambiguous. Authentication/authorization and malformed requests use ordinary 4xx responses.

```mermaid
sequenceDiagram
  participant C as Client
  participant API as Spring Boot
  participant DB as PostgreSQL
  C->>API: Push mutation M123, base v7
  API->>DB: Claim unique user/client/M123
  API->>DB: Check access and version; apply v8
  API->>DB: Store APPLIED result
  DB-->>API: Commit
  API--xC: Response lost
  C->>API: Retry M123
  API->>DB: Claim conflicts; lock/read stored result
  DB-->>API: Original APPLIED result
  API-->>C: Same logical result; no second update
```

The database unique constraint is the idempotency authority. Claim, domain change, and stored result occur in one transaction; if processing fails, all three roll back. A concurrent duplicate blocks at the uniqueness decision and then reads the committed result.

## Optimistic-concurrency conflict

```mermaid
sequenceDiagram
  participant B as Offline client B
  participant A as Client A
  participant S as Server task
  B->>S: Pull task v5
  A->>S: Update with base v5
  S-->>A: APPLIED task v6
  B->>B: Edit local copy while offline
  B->>S: UPDATE with base v5
  S-->>B: CONFLICT (client v5, server v6, both values)
  B->>B: Store conflict; do not overwrite local intent
```

Conflict types:

| Client operation | Server state | Result |
|---|---|---|
| UPDATE base v5 | live v6 | `UPDATE_UPDATE` |
| UPDATE base v5 | tombstone v6 | `UPDATE_DELETE` |
| DELETE base v5 | live v6 | `DELETE_UPDATE` |
| CREATE ID X | any row/tombstone ID X | `CREATE_COLLISION` |
| Same mutation ID again | result already stored | Return stored result |

Delete/delete is an idempotent logical success. Physical purge is not implemented; without a tombstone the server cannot safely authorize a payload-free delete, which is one reason retention needs an explicit client-checkpoint design.

## Pull

`GET /api/sync/pull?workspaceId=<uuid>&sinceToken=<long>` returns tasks, including tombstones, ordered by `syncSequence`. At most 500 records are returned.

Task writers increment one `sync_counter` row inside their transaction. Because PostgreSQL holds that row lock through commit, a later writer cannot make a higher token visible before the lower-token write commits. A plain `nextval()` would not provide this commit-order property.

```mermaid
sequenceDiagram
  participant C as Client
  participant API as Spring Boot
  participant DB as PostgreSQL
  C->>API: Pull workspace, token 120
  API->>DB: Check membership
  API->>DB: SELECT tasks WHERE sequence > 120 ORDER BY sequence LIMIT 501
  DB-->>API: Changes 121..620 + lookahead
  API-->>C: First 500, nextToken 620, hasMore true
  C->>C: Apply rows without local pending intent
  C->>API: Pull token 620
```

The client persists `nextSyncToken` only inside the same local transaction that applies the page. A crash before commit replays the page safely because rows are upserts. A task with pending local intent is not overwritten during pull; its next push will either apply or produce an explicit conflict.

## Conflict resolution

```mermaid
sequenceDiagram
  actor User
  participant UI as Conflict center
  participant DB as IndexedDB
  participant API as Server
  User->>UI: Keep Mine or Manual Merge
  UI->>DB: Resolve old conflict + enqueue UPDATE at current server version
  DB->>API: New mutation with server base version
  API-->>DB: APPLIED new version, or new conflict if server advanced again
  DB-->>UI: Update local task and history
```

- **KEEP_SERVER:** delete the conflicting mutation, apply server row/tombstone, retain resolved conflict history.
- **KEEP_CLIENT:** enqueue the client payload with the conflict’s current server version.
- **MANUAL_MERGE:** same protocol as Keep Client, but with user-edited fields.

For update/delete, the resolution field explicitly authorizes resurrection only when the tombstone version still matches. It is not a blind force-write.

## Retry state machine

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> SYNCING: eligible push
  SYNCING --> APPLIED: acknowledged
  SYNCING --> CONFLICT: stale version
  SYNCING --> PENDING: network failure and attempts < 5
  SYNCING --> FAILED: rejected or attempt limit
  CONFLICT --> PENDING: user creates resolution mutation
  APPLIED --> [*]
```

Transient retry delays are 1, 2, 4, 8 and 16 seconds. Five failed attempts stop automatic retry and make the failure inspectable. This is intentionally simpler than circuit breakers or distributed job queues.
