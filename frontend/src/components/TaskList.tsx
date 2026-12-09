import { useState, type KeyboardEvent } from 'react';
import { MAX_TITLE_LENGTH } from '../lib/limits';
import type { Task } from '../types';
import { PriorityBadge } from './PriorityBadge';

interface Props {
  tasks: Task[];
  onToggle: (task: Task) => void;
  onDelete: (task: Task) => void;
  /** Resolves to false when saving failed, so the row stays in edit mode. */
  onEdit?: (task: Task, title: string) => Promise<boolean | void> | boolean | void;
  emptyMessage?: string;
}

export function TaskList({ tasks, onToggle, onDelete, onEdit, emptyMessage = 'No tasks' }: Props) {
  const [editingId, setEditingId] = useState<number>();
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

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

  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <li key={task.id} data-priority={task.priority} className={task.done ? 'done' : undefined}>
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
              <label>
                <input type="checkbox" checked={task.done} onChange={() => onToggle(task)} />
                <span className="title" onDoubleClick={() => onEdit && startEdit(task)}>
                  {task.title}
                </span>
              </label>
              <PriorityBadge priority={task.priority} />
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
                className="delete"
                aria-label={`Delete ${task.title}`}
                onClick={() => onDelete(task)}
              >
                ×
              </button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
