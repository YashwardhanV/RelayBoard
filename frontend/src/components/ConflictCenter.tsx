import { useState } from 'react';
import { keepClient, keepServer } from '../conflicts/resolution';
import type { ConflictRecord, TaskPayload } from '../types';

export function ConflictCenter({ conflicts, onResolved }: { conflicts: ConflictRecord[]; onResolved: () => void }) {
  const [drafts, setDrafts] = useState<Record<string, TaskPayload>>({});
  if (!conflicts.length) return null;
  return <section className="conflict-center" id="conflicts"><div className="conflict-heading"><span>Needs a human decision</span><h2>{conflicts.length} sync {conflicts.length === 1 ? 'conflict' : 'conflicts'} waiting</h2><p>Two valid versions reached the server. Compare them and choose the result deliberately.</p></div><div className="conflict-grid">{conflicts.map(c => {
    const mine = drafts[c.id] ?? c.conflict.clientData ?? { workspaceId: c.conflict.serverData?.workspaceId ?? '', title: '', description: '', status: 'TODO' };
    const server = c.conflict.serverData;
    return <article className="conflict-card" key={c.id}>
      <div className="conflict-meta"><strong>{c.conflict.type.replace('_', ' ↔ ')}</strong><span>Your base v{c.conflict.clientVersion ?? 'new'} · Server v{c.conflict.serverVersion ?? 'missing'}</span></div>
      <table><thead><tr><th>Field</th><th>Your local copy</th><th>Server copy</th></tr></thead><tbody>
        <tr><td>Title</td><td>{mine.title}</td><td>{server?.title ?? 'DELETED'}</td></tr>
        <tr><td>Status</td><td>{mine.status}</td><td>{server?.status ?? 'DELETED'}</td></tr>
        <tr><td>Description</td><td>{mine.description}</td><td>{server?.description ?? 'DELETED'}</td></tr>
      </tbody></table>
      <details className="merge-editor"><summary>Compose a manual merge</summary><div>
        <label>Title<input required value={mine.title} onChange={e => setDrafts({ ...drafts, [c.id]: { ...mine, title: e.target.value } })}/></label>
        <label>Status<select value={mine.status} onChange={e => setDrafts({ ...drafts, [c.id]: { ...mine, status: e.target.value as TaskPayload['status'] } })}><option value="TODO">Up next</option><option value="IN_PROGRESS">In motion</option><option value="BLOCKED">Waiting</option><option value="DONE">Complete</option></select></label>
        <label>Description<textarea value={mine.description} onChange={e => setDrafts({ ...drafts, [c.id]: { ...mine, description: e.target.value } })}/></label>
      </div></details>
      <div className="conflict-actions"><button type="button" onClick={() => void keepServer(c).then(onResolved)}>Use server</button><button type="button" disabled={!mine.title.trim()} onClick={() => void keepClient(c, mine, 'KEEP_CLIENT').then(onResolved)}>Keep mine</button><button type="button" disabled={!mine.title.trim()} className="merge-button" onClick={() => void keepClient(c, mine, 'MANUAL_MERGE').then(onResolved)}>Apply merge</button></div>
    </article>;
  })}</div></section>;
}
