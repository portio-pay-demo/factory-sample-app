import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { ClearCompletedButton } from './components/ClearCompletedButton';
import { EmptyState } from './components/EmptyState';
import { FeedbackDialog } from './components/FeedbackDialog';
import { ProgressBar } from './components/ProgressBar';
import { SearchBox } from './components/SearchBox';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { applyTheme, getInitialTheme, saveTheme, type Theme } from './lib/theme';
import { greeting, pageTitle } from './lib/user';
import { filterTasks, type Filter } from './lib/filterTasks';
import type { Priority, Task, TaskListResponse } from './types';

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

function SunIcon() {
  return (
    <svg {...iconProps} data-icon="sun">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg {...iconProps} data-icon="moon">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

const FILTERS: {
  value: Filter;
  label: string;
  count: (s: TaskListResponse['summary']) => number;
}[] = [
  { value: 'all', label: 'All', count: (s) => s.total },
  { value: 'open', label: 'Open', count: (s) => s.open },
  { value: 'done', label: 'Done', count: (s) => s.done },
];

export function App() {
  const [data, setData] = useState<TaskListResponse>();
  const [error, setError] = useState<string>();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const feedbackButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const title = pageTitle();
  useEffect(() => {
    document.title = title;
  }, [title]);

  const toggleTheme = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    saveTheme(next);
    setTheme(next);
  };

  const themeLabel = theme === 'dark' ? 'Dark mode' : 'Light mode';

  const run = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action();
      setData(await api.listTasks());
      setError(undefined);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  }, []);

  useEffect(() => {
    void run(async () => {});
  }, [run]);

  const create = async (title: string, priority: Priority) => {
    await run(() => api.createTask(title, priority));
  };
  const addSubtask = (parent: Task, title: string) =>
    run(() => api.createTask(title, 'medium', parent.id));
  const toggle = (task: Task) => run(() => api.setDone(task.id, !task.done));
  const rename = (task: Task, title: string) => run(() => api.updateTitle(task.id, title));
  const remove = (task: Task) => run(() => api.deleteTask(task.id));

  const clearCompleted = () =>
    run(async () => {
      const done = data?.tasks.filter((t) => t.done) ?? [];
      const results = await Promise.allSettled(done.map((t) => api.deleteTask(t.id)));
      const failed = results.find((r) => r.status === 'rejected');
      if (failed) throw failed.reason;
    });

  const backToTop = () => {
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const closeFeedback = () => {
    setFeedbackOpen(false);
    feedbackButtonRef.current?.focus();
  };

  const visibleTasks = data ? filterTasks(data.tasks, filter, query) : [];
  const searchTerm = query.trim();

  return (
    <main>
      <header className="app-header">
        <h1>{title}</h1>
        <div className="header-actions">
          <p className="greeting">{greeting()}</p>
          <button
            type="button"
            className="theme-toggle"
            aria-pressed={theme === 'dark'}
            title={themeLabel}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
            <span className="visually-hidden">{themeLabel}</span>
          </button>
        </div>
      </header>
      {data && <ProgressBar done={data.summary.done} total={data.summary.total} />}
      {error && <p role="alert">{error}</p>}
      <TaskForm onSubmit={create} />
      {!data ? (
        <p>Loading…</p>
      ) : (
        <>
          <p aria-label="summary">
            {data.summary.open} open / {data.summary.done} done
          </p>
          <div className="filter-bar">
            <div role="group" aria-label="filter">
              {FILTERS.map(({ value, label, count }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label} ({count(data.summary)})
                </button>
              ))}
            </div>
            <ClearCompletedButton count={data.summary.done} onClear={clearCompleted} />
          </div>
          {data.tasks.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <SearchBox value={query} onChange={setQuery} />
              <TaskList
                tasks={visibleTasks}
                onToggle={toggle}
                onAddSubtask={addSubtask}
                onEdit={rename}
                onDelete={remove}
                emptyMessage={
                  searchTerm
                    ? `No tasks match "${searchTerm}"`
                    : `No tasks match the "${filter}" filter`
                }
              />
            </>
          )}
        </>
      )}
      <footer className="app-footer">
        <button type="button" className="link-button" onClick={backToTop}>
          Back to top
        </button>
        <a
          className="link-button"
          href="https://docs.port.io"
          target="_blank"
          rel="noopener noreferrer"
        >
          Contact support
        </a>
        <button
          ref={feedbackButtonRef}
          type="button"
          className="link-button"
          onClick={() => setFeedbackOpen(true)}
        >
          Send feedback
        </button>
      </footer>
      {feedbackOpen && (
        <FeedbackDialog
          onClose={closeFeedback}
          onSend={(input) => api.sendFeedback(input).then(() => {})}
        />
      )}
    </main>
  );
}
