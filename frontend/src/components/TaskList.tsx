import { useState, type KeyboardEvent } from 'react';
import { MAX_TITLE_LENGTH } from '../lib/limits';
import type { Task, TaskWithSubtasks } from '../types';
import { PriorityBadge } from './PriorityBadge';

interface Props {
  tasks: TaskWithSubtasks[];
  onToggle: (task: Task) => void;
  onDelete: (task: Task) => void;
  /** Resolves to false when saving failed, so the row stays in edit mode. */
  onEdit?: (task: Task, title: string) => Promise<boolean | void> | boolean | void;
  /** Resolves to false when saving failed, so the input stays open. */
  onAddSubtask?: (parent: Task, title: string) => Promise<boolean | void> | boolean | void;
  emptyMessage?: string;
}

export function TaskList({
  tasks,
  onToggle,
  onDelete,
  onEdit,
  onAddSubtask,
  emptyMessage = 'No tasks',
}: Props) {
  const [editingId, setEditingId] = useState<number>();
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [addingFor, setAddingFor] = useState<number>();
  const [subDraft, setSubDraft] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set());

  if (tasks.length === 0) return <p className="empty">{emptyMessage}</p>;

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setDraft(task.title);
  };
  const cancel = () => setEditingId(undefined);
  const canSave = draft.trim().length > 0 && !saving;

  const save = async (task: Task) => {
    if (!canSave) return;
    setSaving(true);
    try {
      const ok = await onEdit?.(task, draft.trim());
      if (ok !== false) cancel();
    } finally {
      setSaving(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>, task: Task) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void save(task);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  };

  const startAdd = (task: Task) => {
    setAddingFor(task.id);
    setSubDraft('');
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.delete(task.id);
      return next;
    });
  };
  const cancelAdd = () => setAddingFor(undefined);
  const canAdd = subDraft.trim().length > 0 && !saving;

  const saveSubtask = async (parent: Task) => {
    if (!canAdd) return;
    setSaving(true);
    try {
      const ok = await onAddSubtask?.(parent, subDraft.trim());
      if (ok !== false) {
        setSubDraft('');
        cancelAdd();
      }
    } finally {
      setSaving(false);
    }
  };

  const onSubtaskKeyDown = (e: KeyboardEvent<HTMLInputElement>, parent: Task) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      void saveSubtask(parent);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelAdd();
    }
  };

  const toggleCollapsed = (id: number) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <ul className="task-list">
      {tasks.map((task) => {
        const { subtasks } = task;
        const isCollapsed = collapsed.has(task.id);
        const doneCount = subtasks.filter((s) => s.done).length;
        const subtasksId = `subtasks-${task.id}`;
        return (
          <li key={task.id} data-priority={task.priority}>
            <div className={task.done ? 'task-row done' : 'task-row'}>
              {editingId === task.id ? (
                <>
                  <input
                    className="edit-input"
                    aria-label={`Edit title of ${task.title}`}
                    value={draft}
                    maxLength={MAX_TITLE_LENGTH}
                    autoFocus
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => onKeyDown(e, task)}
                  />
                  <button
                    type="button"
                    className="save"
                    disabled={!canSave}
                    onClick={() => void save(task)}
                  >
                    Save
                  </button>
                  <button type="button" className="cancel" onClick={cancel}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  {subtasks.length > 0 && (
                    <button
                      type="button"
                      className="collapse"
                      aria-expanded={!isCollapsed}
                      aria-controls={subtasksId}
                      aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} subtasks of ${task.title}`}
                      onClick={() => toggleCollapsed(task.id)}
                    >
                      {isCollapsed ? '▸' : '▾'}
                    </button>
                  )}
                  <label>
                    <input type="checkbox" checked={task.done} onChange={() => onToggle(task)} />
                    <span className="title" onDoubleClick={() => onEdit && startEdit(task)}>
                      {task.title}
                    </span>
                  </label>
                  {subtasks.length > 0 && (
                    <span
                      className="subtask-count"
                      role="img"
                      aria-label={`${task.title} subtasks done, ${doneCount}/${subtasks.length}`}
                    >
                      {doneCount}/{subtasks.length}
                    </span>
                  )}
                  <PriorityBadge priority={task.priority} />
                  {onAddSubtask && (
                    <button
                      type="button"
                      className="add-subtask"
                      aria-label={`Add subtask to ${task.title}`}
                      onClick={() => startAdd(task)}
                    >
                      Add subtask
                    </button>
                  )}
                  {onEdit && (
                    <button
                      type="button"
                      className="edit"
                      aria-label={`Edit ${task.title}`}
                      onClick={() => startEdit(task)}
                    >
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    className="delete"
                    aria-label={`Delete ${task.title}`}
                    onClick={() => onDelete(task)}
                  >
                    ×
                  </button>
                </>
              )}
            </div>
            {(subtasks.length > 0 || addingFor === task.id) && (
              <ul className="subtask-list" id={subtasksId} hidden={isCollapsed}>
                {subtasks.map((sub) => (
                  <li key={sub.id} className={sub.done ? 'task-row done' : 'task-row'}>
                    <label>
                      <input type="checkbox" checked={sub.done} onChange={() => onToggle(sub)} />
                      <span className="title">{sub.title}</span>
                    </label>
                    <button
                      type="button"
                      className="delete"
                      aria-label={`Delete ${sub.title}`}
                      onClick={() => onDelete(sub)}
                    >
                      ×
                    </button>
                  </li>
                ))}
                {addingFor === task.id && (
                  <li className="task-row">
                    <input
                      className="edit-input"
                      aria-label={`New subtask of ${task.title}`}
                      placeholder="Subtask title"
                      value={subDraft}
                      maxLength={MAX_TITLE_LENGTH}
                      autoFocus
                      onChange={(e) => setSubDraft(e.target.value)}
                      onKeyDown={(e) => onSubtaskKeyDown(e, task)}
                    />
                    <button
                      type="button"
                      className="save"
                      disabled={!canAdd}
                      onClick={() => void saveSubtask(task)}
                    >
                      Add
                    </button>
                    <button type="button" className="cancel" onClick={cancelAdd}>
                      Cancel
                    </button>
                  </li>
                )}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}
