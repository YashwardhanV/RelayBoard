import { useState, type FormEvent } from 'react';
import { deleteTask, updateTask } from '../mutations/queue';
import type { TaskPayload, TaskRecord, TaskStatus } from '../types';
import { AppIcon } from './AppIcon';

const columns: Array<{ status: TaskStatus; label: string; hint: string }> = [
  { status: 'TODO', label: 'Up next', hint: 'Ready to begin' },
  { status: 'IN_PROGRESS', label: 'In motion', hint: 'Actively moving' },
  { status: 'BLOCKED', label: 'Waiting', hint: 'Needs a nudge' },
  { status: 'DONE', label: 'Complete', hint: 'Shipped work' }
];

function TaskCard({ task }: { task: TaskRecord }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<TaskPayload>({ workspaceId: task.workspaceId, title: task.title, description: task.description, status: task.status });
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await updateTask(task, draft);
    setEditing(false);
  };
  const beginEdit = () => {
    setDraft({ workspaceId: task.workspaceId, title: task.title, description: task.description, status: task.status });
    setEditing(true);
  };

  return <article className={`task-card ${task.localState === 'DIRTY' ? 'is-local' : ''}`}>
    <div className="task-card-top"><span className="task-id">TASK-{task.id.slice(0, 4).toUpperCase()}</span>{task.localState === 'DIRTY' ? <span className="local-chip">Local</span> : <span className="version-chip">v{task.version}</span>}</div>
    {editing ? <form className="card-editor" onSubmit={save}>
      <label>Title<input required value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })}/></label>
      <label>Description<textarea value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })}/></label>
      <label>Status<select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value as TaskStatus })}>{columns.map(column => <option key={column.status} value={column.status}>{column.label}</option>)}</select></label>
      <div className="editor-actions"><button type="button" onClick={() => setEditing(false)}>Cancel</button><button type="submit">Save locally</button></div>
    </form> : <>
      <h3>{task.title}</h3><p>{task.description || 'No extra notes yet.'}</p>
      <div className="task-card-footer"><span><AppIcon name="cloud" size={15}/>{task.localState === 'DIRTY' ? 'Awaiting relay' : `Seq ${task.syncSequence}`}</span><div><button type="button" onClick={beginEdit} aria-label={`Edit ${task.title}`}><AppIcon name="edit" size={16}/></button><button type="button" onClick={() => void deleteTask(task)} aria-label={`Delete ${task.title}`}><AppIcon name="trash" size={16}/></button></div></div>
    </>}
  </article>;
}

export function TaskBoard({ tasks }: { tasks: TaskRecord[] }) {
  const visibleTasks = tasks.filter(task => !task.deletedAt);
  return <section className="kanban-board" id="board" aria-label="Task board">
    {columns.map(column => {
      const columnTasks = visibleTasks.filter(task => task.status === column.status);
      return <section className={`board-column column-${column.status.toLowerCase()}`} key={column.status}>
        <header><div><span className="column-dot"/><h2>{column.label}</h2><b>{columnTasks.length}</b></div><p>{column.hint}</p></header>
        <div className="column-stack">{columnTasks.length > 0 ? columnTasks.map(task => <TaskCard key={task.id} task={task}/>) : <div className="empty-column"><span>＋</span><p>Nothing here yet.</p></div>}</div>
      </section>;
    })}
  </section>;
}
