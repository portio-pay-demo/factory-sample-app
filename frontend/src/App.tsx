import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { ClearCompletedButton } from './components/ClearCompletedButton';
import { ProgressBar } from './components/ProgressBar';
import { TaskForm } from './components/TaskForm';
import { TaskList } from './components/TaskList';
import { applyTheme, getInitialTheme, saveTheme, type Theme } from './lib/theme';
import { pageTitle } from './lib/user';
import { filterTasks, type Filter } from './lib/filterTasks';
import type { Priority, Task, TaskListResponse } from './types';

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
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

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

  const visibleTasks = data ? filterTasks(data.tasks, filter) : [];

  return (
    <main>
      <header className="app-header">
        <h1>{title}</h1>
        <button
          type="button"
          className="theme-toggle"
          aria-pressed={theme === 'dark'}
          onClick={toggleTheme}
        >
          Dark mode
        </button>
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
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label} ({count(data.summary)})
                </button>
              ))}
            </div>
            <ClearCompletedButton count={data.summary.done} onClear={clearCompleted} />
          </div>
          <TaskList
            tasks={visibleTasks}
            onToggle={toggle}
            onEdit={rename}
            onDelete={remove}
            emptyMessage={
              data.tasks.length > 0 ? `No tasks match the "${filter}" filter` : undefined
            }
          />
        </>
      )}
    </main>
  );
}
