import type { Task, TaskWithSubtasks } from '../src/types';

export const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: 1,
  title: 'Task',
  priority: 'medium',
  done: false,
  parentId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

export const makeTaskWithSubtasks = (
  overrides: Partial<TaskWithSubtasks> = {},
): TaskWithSubtasks => ({ ...makeTask(), subtasks: [], ...overrides });
