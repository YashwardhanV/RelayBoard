# ER Diagram

```mermaid
erDiagram
  WORKSPACES ||--o{ WORKSPACE_MEMBERSHIPS : authorizes
  WORKSPACES ||--o{ TASKS : owns
  WORKSPACES {
    uuid id PK
    varchar name
    timestamptz created_at
  }
  WORKSPACE_MEMBERSHIPS {
    bigint id PK
    varchar username UK
    uuid workspace_id UK,FK
    varchar role
  }
  TASKS {
    uuid id PK
    uuid workspace_id FK
    varchar title
    varchar description
    varchar status
    bigint version
    bigint sync_sequence
    timestamptz created_at
    timestamptz updated_at
    timestamptz deleted_at
  }
  PROCESSED_MUTATIONS {
    bigint id PK
    varchar username UK
    varchar client_id UK
    uuid mutation_id UK
    jsonb result_json
    timestamptz created_at
    timestamptz completed_at
  }
  SYNC_COUNTER {
    smallint id PK
    bigint value
  }
```

`PROCESSED_MUTATIONS` has a composite unique constraint over `(username, client_id, mutation_id)`. It intentionally has no foreign key to `TASKS`: a rejected mutation, a delete of an already-missing task, or a future retention policy must still preserve an idempotent result independently.

`SYNC_COUNTER` contains one row. Updating it takes a transactional row lock until commit, so a later writer cannot publish a higher token before the lower-token transaction commits. This avoids the commit-order gap of a non-transactional PostgreSQL sequence. It is an intentional single-database serialization point, acceptable for this portfolio scope.

`deleted_at` is a tombstone. Physical deletion immediately after a user delete would make a later pull indistinguishable from “this task never existed,” so an offline client could keep a stale local copy forever. Cleanup is deferred until a future retention policy can prove all supported clients have moved beyond the tombstone sequence.
