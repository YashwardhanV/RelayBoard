# Benchmark Results

## Status

**Not executed in this repository snapshot.** No performance or reliability number below is presented as a result. This is deliberate: the current build environment did not provide Docker/Maven dependencies needed to run the full stack, and fabricating measurements would make the resume claims indefensible.

## Reproduction

1. Start a clean stack with `docker compose up --build`.
2. Record the environment below.
3. Run at least five warm measured runs: `node scripts/benchmark.mjs benchmark-results-run-N.json`.
4. Preserve every raw JSON output.
5. Report median plus min/max; do not select only the fastest run.
6. Reset the PostgreSQL volume between experiment groups when database growth could bias comparison.

## Environment record

| Field | Value |
|---|---|
| Date/time | NOT RECORDED |
| Machine/CPU/RAM | NOT RECORDED |
| Operating system | NOT RECORDED |
| Java version | NOT RECORDED |
| Spring Boot version | 3.4.2 (configured, not benchmarked) |
| Node version | NOT RECORDED |
| Browser version | Not used by the Node runner; record separately for UI tests |
| PostgreSQL version | 16 Alpine image (configured, not benchmarked) |
| Docker version/resources | NOT RECORDED |
| Git commit | NOT RECORDED |
| Runs per scenario | Target: at least 5; actual: 0 |

## Bulk pending mutations

| Queued mutations | Local records before run | Runs | Median duration | Min–max | Median mutations/s | Failures |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | NOT MEASURED | 0 | NOT MEASURED | NOT MEASURED | NOT MEASURED | NOT MEASURED |
| 1,000 | NOT MEASURED | 0 | NOT MEASURED | NOT MEASURED | NOT MEASURED | NOT MEASURED |
| 5,000 | NOT MEASURED | 0 | NOT MEASURED | NOT MEASURED | NOT MEASURED | NOT MEASURED |

## Incremental pull

The current runner creates server records and can pull from token 0. Add a controlled experiment that records total server task count, number modified after a saved token, response record count and response bytes. Do not state a reduction percentage until both full and incremental transfer bytes are measured under the same dataset.

| Total server records | Records modified | Full-pull records/bytes | Incremental records/bytes | Runs |
|---:|---:|---:|---:|---:|
| NOT MEASURED | NOT MEASURED | NOT MEASURED | NOT MEASURED | 0 |

## Duplicate mutation reliability

| Requests | Unique mutation IDs | Server rows with target entity ID | Task version increments | Runs |
|---:|---:|---:|---:|---:|
| NOT MEASURED | NOT MEASURED | NOT MEASURED | NOT MEASURED | 0 |

Expected invariant: one server application for one mutation ID. The automated integration test proves this scenario functionally, but a test assertion is not a benchmark measurement.

## Conflict reliability

| Conflicts expected | Conflicts detected | Silent overwrites | Runs |
|---:|---:|---:|---:|
| NOT MEASURED | NOT MEASURED | NOT MEASURED | 0 |

Expected invariant for controlled stale-version cases: `silent overwrites = 0`. Publish that value only after the benchmark output confirms it.

## Interpretation rules

- Separate setup time from sync duration.
- Keep debug logging and Docker resource limits constant.
- A single developer-laptop run does not establish scalability or production capacity.
- Conflict “detection rate” is meaningful only when expected conflicts are generated deterministically.
- Save raw data; resume bullets must trace to a row in this file and its raw output.

