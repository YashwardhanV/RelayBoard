import type { PendingMutation, SyncHistory } from '../types';
import { AppIcon } from './AppIcon';

export function SyncInspector({ pending, history }: { pending: PendingMutation[]; history: SyncHistory[] }) {
  return <aside className="sync-inspector" id="sync-inspector">
    <div className="inspector-heading"><div><span className="section-kicker">Under the hood</span><h2>Sync inspector</h2></div><span className="live-dot">Live</span></div>
    <section className="inspector-section"><header><span>Mutation queue</span><b>{pending.length}</b></header>{pending.length > 0 ? <div className="mutation-list">{pending.map(mutation => <article className="mutation-row" key={mutation.mutationId}><span className={`mutation-symbol operation-${mutation.operation.toLowerCase()}`}>{mutation.operation.slice(0, 1)}</span><div><strong>{mutation.operation} · {mutation.status}</strong><code>{mutation.mutationId.slice(0, 8)}</code><small>Base {mutation.baseVersion ?? 'new'} · attempt {mutation.attemptCount}</small>{mutation.lastError ? <em>{mutation.lastError}</em> : null}</div></article>)}</div> : <div className="empty-inspector"><AppIcon name="cloud"/><strong>Queue is clear</strong><span>Every local change has a server result.</span></div>}</section>
    <section className="inspector-section"><header><span>Recent cycles</span><b>{history.length}</b></header>{history.length > 0 ? <div className="history-list">{history.map(item => <article key={item.id}><i className={item.error ? 'failed' : ''}/><div><strong>{item.error ? 'Sync interrupted' : 'Sync completed'}</strong><span>{new Date(item.finishedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ↑{item.pushed} ↓{item.pulled} ⚡{item.conflicts}</span></div></article>)}</div> : <p className="inspector-copy">Run the first sync to see each reconciliation cycle here.</p>}</section>
    <div className="protocol-card"><span>Protocol note</span><p>Each queued mutation carries the server version it started from. Stale writes become visible conflicts, never silent overwrites.</p></div>
  </aside>;
}

