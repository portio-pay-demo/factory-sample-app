export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: number;
  title: string;
  priority: Priority;
  done: boolean;
  parentId: number | null;
  createdAt: string;
}

export interface FeedbackInput {
  message: string;
  email?: string;
}

export interface TaskWithSubtasks extends Task {
  subtasks: Task[];
}

export interface TaskListResponse {
  tasks: TaskWithSubtasks[];
  summary: { total: number; done: number; open: number };
}
