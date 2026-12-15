import { useRef, useState } from 'react';
import { MAX_LIST_NAME_LENGTH } from '../lib/listName';

interface Props {
  name: string;
  onSave: (name: string) => void;
}

export function ListNameEditor({ name, onSave }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(name);
  // Enter/Escape end the edit and unmount the input, which can also fire blur.
  const finished = useRef(false);

  const start = () => {
    finished.current = false;
    setDraft(name);
    setEditing(true);
  };

  const finish = (save: boolean) => {
    if (finished.current) return;
    finished.current = true;
    setEditing(false);
    if (save) onSave(draft);
  };

  if (!editing) {
    return (
      <div className="list-name">
        <h1>{name}</h1>
        <button type="button" className="list-name-edit" title="Edit list name" onClick={start}>
          <svg
            width={16}
            height={16}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
          <span className="visually-hidden">Edit list name</span>
        </button>
      </div>
    );
  }

  return (
    <div className="list-name">
      <input
        type="text"
        className="list-name-input"
        aria-label="List name"
        value={draft}
        maxLength={MAX_LIST_NAME_LENGTH}
        autoFocus
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            finish(true);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            finish(false);
          }
        }}
      />
    </div>
  );
}
