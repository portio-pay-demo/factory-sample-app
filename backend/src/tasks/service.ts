import type { Priority, Task, TaskWithSubtasks } from './types.js';

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/** Open tasks first, then by priority, then oldest first. */
export function sortTasks<T extends Task>(tasks: T[]): T[] {
  return [...tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
      a.createdAt.localeCompare(b.createdAt) ||
      a.id - b.id,
  );
}

/** Sorted top-level tasks, each with its sub-tasks in creation order. */
export function nestTasks(tasks: Task[]): TaskWithSubtasks[] {
  const children = new Map<number, Task[]>();
  for (const task of tasks) {
    if (task.parentId === null) continue;
    children.set(task.parentId, [...(children.get(task.parentId) ?? []), task]);
  }
  const byAge = (a: Task, b: Task) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id;
  return sortTasks(tasks.filter((t) => t.parentId === null)).map((task) => ({
    ...task,
    subtasks: (children.get(task.id) ?? []).sort(byAge),
  }));
}

/** Counts the tasks it is given; pass top-level tasks only. */
export function summarize(tasks: Task[]): { total: number; done: number; open: number } {
  const done = tasks.filter((t) => t.done).length;
  return { total: tasks.length, done, open: tasks.length - done };
}
