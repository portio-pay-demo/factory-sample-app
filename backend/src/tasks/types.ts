export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  priority: Priority;
  done: boolean;
  /** Id of the parent task, or null for a top-level task. Nesting is one level deep. */
  parentId: number | null;
  createdAt: string;
}

export interface TaskWithSubtasks extends Task {
  subtasks: Task[];
}

export interface NewTask {
  title: string;
  priority: Priority;
  parentId?: number | null;
}

export interface TaskRepository {
  list(): Promise<Task[]>;
  get(id: number): Promise<Task | undefined>;
  create(input: NewTask): Promise<Task>;
  setDone(id: number, done: boolean): Promise<Task | undefined>;
  updateTitle(id: number, title: string): Promise<Task | undefined>;
  /** Removes the task together with its sub-tasks. */
  remove(id: number): Promise<boolean>;
}
