# RelayBoard

Offline-first task synchronization with a React/IndexedDB client and a server-authoritative Spring Boot/PostgreSQL backend. The project is intentionally focused on consistency failures rather than business-feature breadth.

The client uses a responsive editorial kanban interface: a workspace rail, four task stages, inline card editing, an offline canvas banner, a live mutation inspector and a dedicated conflict-comparison surface. The synchronization mechanics stay visible without making the product feel like an internal debug dashboard.

## What it demonstrates

- Immediate local edits and a durable IndexedDB mutation queue
- Incremental push/pull synchronization with a commit-ordered PostgreSQL counter token
- JPA `@Version` plus explicit base-version conflict detection
- Durable mutation idempotency for lost-response retries
- Update/update, update/delete, delete/update and create-collision conflicts
- Keep Server, Keep Client and Manual Merge resolution with conflict history
- Soft-delete tombstones, bounded retry/backoff and partial-batch recovery
- Spring Security workspace authorization, Testcontainers integration tests, Docker Compose and CI

## Architecture

```mermaid
flowchart LR
  React["React + TypeScript"] --> IDB["IndexedDB"]
  React --> Sync["Sync engine"]
  Sync --> API["Spring Boot REST"]
  API --> PG["PostgreSQL"]
```

The UI reads its local working copy. An edit atomically updates the task and queues a UUID mutation. The engine pushes eligible mutations, handles per-item results, then pulls records whose server sequence is greater than its workspace token. The server is always authoritative.

See [Architecture](docs/ARCHITECTURE.md), [Protocol](docs/SYNC_PROTOCOL.md), and [ER diagram](docs/ER_DIAGRAM.md).

## Local storage

| IndexedDB table | Purpose |
|---|---|
| `tasks` | Working copy rendered by React |
| `pendingMutations` | CREATE/UPDATE/DELETE outbox, state, attempt count and base version |
| `syncMetadata` | Stable client ID and per-workspace sync token |
| `conflicts` | Open and resolved conflict history |
| `syncHistory` | Push/pull counts, time and errors for each cycle |

IndexedDB, not `localStorage`, owns application data. `localStorage` is used only for the demo offline toggle.

## Mutation and idempotency model

Each mutation contains `mutationId`, entity type/id, operation, base version, payload, creation time and optional resolution intent. The server’s unique `(username, client_id, mutation_id)` constraint claims a mutation. Its result JSON is committed in the same transaction as the task change.

If the response is lost, retrying the same mutation returns the stored logical result without incrementing the task version again. Queue entries are deleted only after `APPLIED` or an explicit conflict decision.

## Optimistic concurrency and conflicts

A client that downloaded version 7 sends `baseVersion: 7`. If the server is version 8, the change is not applied. The batch response contains `CONFLICT` with client/server versions and values. The protocol uses HTTP 200 for a valid mixed batch and puts conflict status on each item; authentication, authorization and invalid request shapes still use HTTP 4xx.

The entity also uses JPA `@Version`. Explicit checking creates understandable conflict data; Hibernate protects the final write race between server transactions.

Conflict resolution never blindly overwrites. Keep Client and Manual Merge create a new mutation using the conflict’s current server version. If the server changes again first, another conflict is correct. Keep Server discards the pending intent and adopts the authoritative row/tombstone.

## Tombstones and incremental pull

Deleting a task sets `deleted_at`, increments its JPA version and assigns a new `sync_sequence`. The row remains pullable so clients that were offline learn about the deletion. Immediate physical deletion would leave those clients with undetectable stale records.

Pull uses `sync_sequence > sinceToken`, ordered and paged. The token advances only to the last applied page item. A transactional single-row counter holds its lock until commit, preventing a lower token from committing after a higher token was already observed. This avoids full downloads, timestamp boundary gaps and raw-sequence commit-order gaps without introducing an event log.

## Failure handling

- Network timeout/unavailable: mutation returns to `PENDING`, attempts increment, and the client waits 1/2/4/8/16 seconds.
- Five failed attempts: state becomes inspectable `FAILED` and automatic retry stops.
- Response lost after commit: same mutation ID returns stored result.
- Mid-batch failure: earlier mutations may be committed; the uncertain remainder stays queued and is safe to retry.
- Pull replay after local crash: task upserts are idempotent and token/task updates share an IndexedDB transaction.

## Security

Spring Security authenticates the demo principal. `WorkspaceAuthorizer` checks server-owned membership for every push target and pull workspace. The server never accepts a client-supplied `userId` as authority. Demo HTTP Basic passwords are deliberately simple for a five-minute local review; use TLS plus OIDC/JWT and encoded, persistent users in a deployment.

Demo users (password `password`):

| User | Access |
|---|---|
| `alice` | Demo workspace owner |
| `bob` | Demo workspace member |
| `mallory` | Separate private workspace only |

## Run

Requirements: Docker with Compose.

```bash
cp .env.example .env
docker compose up --build
```

Open `http://localhost:3000`. Backend health is `http://localhost:8080/actuator/health`.

For local development without Compose, run PostgreSQL 16, then `mvn spring-boot:run` in `backend` and `npm install && npm run dev` in `frontend`.

## Five-minute demo

1. Open two independent browser profiles at `http://localhost:3000`; choose Alice in one and Bob in the other.
2. Sync both so they hold the same task/version.
3. In Bob’s profile use the network icon to enter offline mode, edit the seeded task, and inspect its mutation ID/base version in the Sync Inspector.
4. In Alice’s profile edit the same task and **Sync now**; the server advances its version.
5. Bring Bob online and sync. The Conflict Center shows both field sets and versions.
6. Select Keep Mine, Keep Server, or edit Manual Merge. Observe the resolution mutation use the current server version.
7. For idempotency, run the benchmark duplicate probe or resend an identical request and verify the task version changes once.

The app’s offline toggle blocks only its sync engine; browser DevTools offline mode can additionally demonstrate real transport failures.

## Tests

```bash
cd backend && mvn verify
cd frontend && npm test && npm run build
```

Backend coverage includes conflict classification, Mockito ordering, authenticated MockMvc/Testcontainers tests for stale updates, duplicate/lost-response retry, update/delete, delete propagation and unauthorized pull. Testcontainers tests require a running Docker daemon and fail without one. Frontend tests currently cover retry calculation; IndexedDB engine tests are a known gap.

## Benchmarks

Start the stack, then run:

```bash
node scripts/benchmark.mjs benchmark-results.json
```

The suite measures 100/1,000/5,000 queued creates, duplicate mutation applications, and controlled conflicts. Review raw output and copy real values into [Benchmark Results](docs/BENCHMARK_RESULTS.md). The repository intentionally ships no invented performance numbers.

## Repository map

```text
backend/       Spring Boot API, security, sync service, JPA, Flyway, tests
frontend/      React UI, IndexedDB database, mutation queue, sync engine
docs/          Architecture, protocol, ER model, benchmarks
scripts/       Reproducible benchmark runner
```

## Known limitations

- One Task domain and fixed demo workspace UI.
- No multi-tab sync leader election or service worker/background-sync API.
- Conflict detection is record-version based; different-field edits still require a user decision.
- No tombstone or processed-mutation retention job.
- Pull has a fixed 500-row page and no snapshot watermark; concurrent writes appear in a later page/cycle safely.
- The rare Hibernate optimistic-lock race should be mapped to the normal conflict DTO instead of surfacing as a 500.
- HTTP Basic demo identity is not a deployment-ready user system.
- No accessibility audit or end-to-end browser test yet.

## Future improvements

Prioritize Testcontainers race tests, an IndexedDB fake-based engine test suite, multi-tab coordination, retention rules backed by per-client checkpoints, and OIDC/JWT. Automatic three-way merge is optional only after merge-base semantics are well tested. Kafka, CRDTs, event sourcing, microservices and Kubernetes are intentionally not on the roadmap for this problem.

## Reference and authorship note

These repositories were studied for concepts: [anfen/dync](https://github.com/anfen/dync), [selasijean/zerodrift](https://github.com/selasijean/zerodrift), [Dancode-188/synckit](https://github.com/Dancode-188/synckit) and [Arsenoal/syncforge](https://github.com/Arsenoal/syncforge). No upstream source file was copied or renamed. Their observed MIT/Apache-2.0 licenses remain with their authors; consult upstream before reusing any code.
