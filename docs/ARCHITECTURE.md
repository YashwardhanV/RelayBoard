# Architecture

## Scope

RelayBoard synchronizes ordinary task records after offline modification. It is a modular monolith, not a general distributed database. The server is authoritative; the browser owns a durable working copy and outbox.

```mermaid
flowchart TB
  UI["React task UI"] --> IDB["IndexedDB: tasks, queue, conflicts"]
  UI --> Engine["Sync engine"]
  Engine --> IDB
  Engine --> REST["Spring Boot REST API"]
  REST --> OCC["Mutation processor + OCC"]
  OCC --> PG["PostgreSQL"]
```

## Components

| Layer | Main modules | Responsibility |
|---|---|---|
| React UI | `App`, `WorkspaceSidebar`, `BoardHeader`, `TaskBoard`, `SyncInspector`, `ConflictCenter` | Render the responsive kanban workspace, expose local/sync state, and accept conflict decisions |
| Local database | `frontend/src/db` | IndexedDB schema and atomic local transactions |
| Mutation layer | `frontend/src/mutations/queue.ts` | Optimistic writes and queue compaction per entity |
| Sync engine | `frontend/src/sync/engine.ts` | Push, result handling, incremental pull, retry state, sync history |
| REST boundary | `SyncController`, DTO records | Validate stable wire contract |
| Application service | `SyncService`, `MutationProcessor` | Process each mutation transactionally, authorize, detect conflicts, assign sequence |
| Persistence | JPA repositories, Flyway schema | Versioned tasks, tombstones, membership and idempotency records |
| Security | `SecurityConfig`, `WorkspaceAuthorizer` | Authenticate and enforce server-owned workspace access |

## Correctness invariants

1. A task write succeeds only when `baseVersion == current version`, except an intentional conflict-resolution mutation that still targets the current version.
2. A processed `(username, clientId, mutationId)` returns its stored result and never applies twice.
3. Every committed task change receives an increasing `sync_sequence`.
4. Pull advances only to the last returned sequence, so pagination cannot skip changes.
5. A tombstone is a normal versioned change and remains pullable.
6. The authenticated username, not a client-supplied user ID, determines workspace access.
7. A local mutation is removed only after an `APPLIED` response or an explicit user resolution.

## Why both `@Version` and explicit checking?

`Task.version` is a JPA `@Version` column, so Hibernate protects against two server transactions updating the same row concurrently. The protocol also explicitly compares `baseVersion` before editing. Explicit comparison produces a domain-specific conflict body (client version/data and server version/data); `@Version` is the final database-write safety net. A production hardening pass should translate the rare `OptimisticLockException` race into the same conflict shape.

## Change token choice

`updated_at > last_sync_time` is simple but has equality/precision windows and requires careful snapshot boundaries. A raw PostgreSQL sequence is also unsafe as a cursor because value 10 can be allocated, value 11 can commit and be pulled, then 10 can commit too late. RelayBoard instead increments a one-row `sync_counter` inside the task transaction. Its row lock serializes token assignment until the prior writer commits. It is not an event log: only the latest task row is stored. A pull token means “the greatest committed change sequence this client has consumed for this workspace.”

## Partial failure

Push mutations are separate Spring transactions. Earlier results may commit before a later mutation fails. The client handles each result independently, retains unacknowledged entries, and then pulls. This deliberately avoids pretending a network batch is all-or-nothing. Idempotency makes retrying the uncertain suffix safe.

## Consistency model

The local UI is immediately consistent with the user’s own optimistic edit. Different clients may temporarily diverge while offline. After successful push/pull and conflict resolution they converge to server state. This is eventual consistency within a server-authoritative application, not peer-to-peer convergence.

## Deliberate limits

- One entity type (`Task`) and one backend/database.
- Maximum 100 mutations per push and 500 changes per pull page.
- No realtime channel, service worker, multi-tab leader election, automatic merge, or tombstone cleanup.
- Demo HTTP Basic credentials are for local review; replace with OIDC/JWT and TLS before deployment.
- The processed-mutation table has no retention job in v1.
