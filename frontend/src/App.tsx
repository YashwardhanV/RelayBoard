import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { createTask } from './mutations/queue';
import { isSimulatedOffline, setSimulatedOffline, syncNow } from './sync/engine';
import { useSyncStatus } from './hooks/useSyncStatus';
import { BoardHeader } from './components/BoardHeader';
import { ConflictCenter } from './components/ConflictCenter';
import { SyncInspector } from './components/SyncInspector';
import { TaskBoard } from './components/TaskBoard';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';

const workspaceId = '11111111-1111-1111-1111-111111111111';

export default function App() {
  const tasks = useLiveQuery(() => db.tasks.where('workspaceId').equals(workspaceId).toArray(), []) ?? [];
  const pending = useLiveQuery(() => db.pendingMutations.toArray(), []) ?? [];
  const conflicts = useLiveQuery(() => db.conflicts.where('state').equals('OPEN').toArray(), []) ?? [];
  const history = useLiveQuery(() => db.syncHistory.orderBy('id').reverse().limit(5).toArray(), []) ?? [];
  const status = useSyncStatus();
  const [username, setUsername] = useState('alice');
  const [simulatedOffline, setOfflineState] = useState(() => isSimulatedOffline());

  const credentials = { username, password: 'password' };
  const sync = () => syncNow(workspaceId, credentials);
  const toggleOffline = () => {
    const next = !simulatedOffline;
    setSimulatedOffline(next);
    setOfflineState(next);
    if (!next) void sync();
  };

  useEffect(() => {
    const timer = window.setInterval(() => { void syncNow(workspaceId, { username, password: 'password' }); }, 15_000);
    const online = () => { void syncNow(workspaceId, { username, password: 'password' }); };
    window.addEventListener('online', online);
    return () => { window.clearInterval(timer); window.removeEventListener('online', online); };
  }, [username]);

  return <div className="application-shell">
    <WorkspaceSidebar username={username} conflictCount={conflicts.length} onUsernameChange={setUsername}/>
    <main className="workspace-main">
      <BoardHeader username={username} status={status} pendingCount={pending.length} simulatedOffline={simulatedOffline} onToggleOffline={toggleOffline} onSync={() => { void sync(); }} onCreate={title => createTask(workspaceId, title)}/>
      {status === 'OFFLINE' ? <div className="offline-banner" role="status"><span>Offline canvas</span><p>Keep moving. Changes are saved on this device and will relay when the connection returns.</p></div> : null}
      <ConflictCenter conflicts={conflicts} onResolved={() => { void sync(); }}/>
      <div className="board-layout"><TaskBoard tasks={tasks}/><SyncInspector pending={pending} history={history}/></div>
      <footer className="workspace-footer"><span>RelayBoard · Offline synchronization study</span><span>Local-first UI · Server-authoritative truth</span></footer>
    </main>
  </div>;
}

