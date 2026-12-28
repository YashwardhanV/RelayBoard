import { AppIcon } from './AppIcon';

interface WorkspaceSidebarProps {
  username: string;
  conflictCount: number;
  onUsernameChange: (username: string) => void;
}

export function WorkspaceSidebar({ username, conflictCount, onUsernameChange }: WorkspaceSidebarProps) {
  return <aside className="workspace-sidebar">
    <div className="brand-lockup"><span className="brand-mark">R</span><div><strong>RelayBoard</strong><small>Local work, in motion.</small></div></div>
    <div className="workspace-switcher"><span className="workspace-avatar">SF</span><div><small>Workspace</small><strong>Studio Flow</strong></div><span className="workspace-caret">⌄</span></div>
    <nav className="primary-nav" aria-label="Workspace navigation">
      <a className="nav-item active" href="#board"><AppIcon name="board"/><span>Task board</span></a>
      <a className="nav-item" href="#conflicts"><AppIcon name="conflict"/><span>Conflicts</span>{conflictCount > 0 ? <b>{conflictCount}</b> : null}</a>
      <a className="nav-item" href="#sync-inspector"><AppIcon name="pulse"/><span>Sync inspector</span></a>
    </nav>
    <div className="sidebar-note"><span>Tip</span><p>Turn the network off, edit a card, then reconnect to watch RelayBoard reconcile it.</p></div>
    <div className="identity-control">
      <label htmlFor="demo-user">Demo identity</label>
      <div className="identity-row"><span className="user-avatar">{username.slice(0, 1).toUpperCase()}</span><select id="demo-user" value={username} onChange={event => onUsernameChange(event.target.value)}><option value="alice">Alice · Owner</option><option value="bob">Bob · Member</option><option value="mallory">Mallory · Private</option></select></div>
    </div>
  </aside>;
}

