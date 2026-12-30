import { writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import os from 'node:os';

const api = process.env.RELAYBOARD_API ?? 'http://localhost:8080/api';
const workspaceId = '11111111-1111-1111-1111-111111111111';
const auth = `Basic ${Buffer.from('alice:password').toString('base64')}`;
const headers = { 'Content-Type': 'application/json', Authorization: auth };
const payload = title => ({ workspaceId, title, description: 'benchmark generated', status: 'TODO' });
const mutation = (id, operation = 'CREATE', baseVersion = null, taskPayload = payload(`Benchmark ${id}`), entityId = crypto.randomUUID()) => ({ mutationId: id, entityType: 'TASK', entityId, operation, baseVersion, payload: taskPayload, createdAt: new Date().toISOString(), resolution: null });

async function push(clientId, mutations) {
  const response = await fetch(`${api}/sync/push`, { method: 'POST', headers, body: JSON.stringify({ clientId, mutations }) });
  if (!response.ok) throw new Error(`push failed: HTTP ${response.status}`);
  return response.json();
}

async function bulk(count) {
  const values = Array.from({ length: count }, () => mutation(crypto.randomUUID()));
  const started = performance.now(); let failures = 0;
  for (let index = 0; index < values.length; index += 100) {
    const response = await push(`benchmark-bulk-${count}`, values.slice(index, index + 100));
    failures += response.results.filter(result => result.status !== 'APPLIED').length;
  }
  const durationMs = performance.now() - started;
  return { queuedMutations: count, durationMs: Number(durationMs.toFixed(2)), mutationsPerSecond: Number((count / durationMs * 1000).toFixed(2)), failures };
}

async function duplicateReliability() {
  const mutationId = crypto.randomUUID(); const entityId = crypto.randomUUID(); const item = mutation(mutationId, 'CREATE', null, payload('Duplicate probe'), entityId);
  const requests = 20;
  for (let i = 0; i < requests; i++) await push('benchmark-duplicate', [item]);
  const pulled = await fetch(`${api}/sync/pull?workspaceId=${workspaceId}&sinceToken=0`, { headers }).then(r => r.json());
  return { requests, uniqueMutations: 1, serverRecordsWithEntityId: pulled.tasks.filter(task => task.id === entityId).length };
}

async function conflictReliability(count = 25) {
  let detected = 0, silentOverwrites = 0;
  for (let i = 0; i < count; i++) {
    const entityId = crypto.randomUUID();
    const created = await push('benchmark-conflict-setup', [mutation(crypto.randomUUID(), 'CREATE', null, payload(`Conflict ${i}`), entityId)]);
    const base = created.results[0].task.version;
    const winner = mutation(crypto.randomUUID(), 'UPDATE', base, payload(`Winner ${i}`), entityId);
    const stale = mutation(crypto.randomUUID(), 'UPDATE', base, payload(`Stale ${i}`), entityId);
    await push('benchmark-conflict-a', [winner]);
    const result = await push('benchmark-conflict-b', [stale]);
    if (result.results[0].status === 'CONFLICT') detected++;
    if (result.results[0].status === 'APPLIED') silentOverwrites++;
  }
  return { conflictsExpected: count, conflictsDetected: detected, silentOverwrites };
}

const report = {
  measuredAt: new Date().toISOString(), machine: `${os.type()} ${os.release()} ${os.arch()} / ${os.cpus()[0]?.model ?? 'unknown'} / ${Math.round(os.totalmem()/1024/1024)} MiB`,
  node: process.version, runsPerScenario: 1, bulk: [], duplicate: null, conflicts: null
};
for (const count of [100, 1000, 5000]) report.bulk.push(await bulk(count));
report.duplicate = await duplicateReliability();
report.conflicts = await conflictReliability();
const target = process.argv[2] ?? 'benchmark-results.json';
await writeFile(target, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(report, null, 2));

