import { useState, type FormEvent } from 'react';
import { AppIcon } from './AppIcon';
import type { SyncStatus } from '../sync/engine';

interface BoardHeaderProps {
  username: string;
  status: SyncStatus;
  pendingCount: number;
  simulatedOffline: boolean;
  onToggleOffline: () => void;
  onSync: () => void;
  onCreate: (title: string) => Promise<void>;
}

export function BoardHeader({ username, status, pendingCount, simulatedOffline, onToggleOffline, onSync, onCreate }: BoardHeaderProps) {
  const [title, setTitle] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const firstName = username.charAt(0).toUpperCase() + username.slice(1);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nextTitle = title.trim();
    if (!nextTitle) return;
    await onCreate(nextTitle);
    setTitle('');
    setComposerOpen(false);
  };

  return <>
    <div className="utility-bar">
      <div className="breadcrumb"><span>Studio Flow</span><b>/</b><strong>Task board</strong></div>
      <div className="network-actions">
        <span className={`connection-pill ${status.toLowerCase()}`} aria-live="polite"><i/><span>{status === 'ONLINE' ? 'All changes synced' : status === 'SYNCING' ? 'Reconciling changes' : status === 'OFFLINE' ? 'Working locally' : 'Sync needs attention'}</span></span>
        <button className="icon-button" type="button" onClick={onToggleOffline} aria-label={simulatedOffline ? 'Return online' : 'Simulate offline mode'} title={simulatedOffline ? 'Return online' : 'Simulate offline'}><AppIcon name="wifi"/></button>
        <button className="icon-button" type="button" onClick={onSync} aria-label="Synchronize now" title="Sync now"><AppIcon name="refresh"/></button>
      </div>
    </div>
    <section className="board-heading">
      <div><span className="section-kicker">Today’s focus</span><h1>Make the work<br/><em>move.</em></h1><p>Welcome back, {firstName}. Your board stays responsive even when the network does not.</p></div>
      <div className="heading-actions"><div className="local-count"><strong>{pendingCount}</strong><span>local {pendingCount === 1 ? 'change' : 'changes'} waiting</span></div><button className="primary-action" type="button" onClick={() => setComposerOpen(open => !open)}><AppIcon name="plus"/><span>New task</span></button></div>
    </section>
    {composerOpen ? <form className="task-composer" onSubmit={submit}><label htmlFor="new-task-title">Add a task to the local board</label><div><input id="new-task-title" required autoFocus value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Prepare the release walkthrough"/><button type="submit">Add locally <AppIcon name="arrow"/></button></div><small>It appears immediately and syncs in the background.</small></form> : null}
  </>;
}
