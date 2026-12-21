import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { Task } from '../../src/types';

/** A small stateful fake of the backend API, reset between tests. */
export function createFakeBackend() {
  let tasks: Task[] = [];
  let nextId = 1;
  let feedback: { message: string; email?: string }[] = [];

  const listResponse = () => {
    const top = tasks.filter((t) => t.parentId === null);
    const done = top.filter((t) => t.done).length;
    return {
      tasks: top.map((t) => ({ ...t, subtasks: tasks.filter((s) => s.parentId === t.id) })),
      summary: { total: top.length, done, open: top.length - done },
    };
  };

  const server = setupServer(
    http.get('*/api/tasks', () => HttpResponse.json(listResponse())),
    http.post('*/api/tasks', async ({ request }) => {
      const body = (await request.json()) as Pick<Task, 'title' | 'priority'> & {
        parentId?: number;
      };
      const task: Task = {
        id: nextId++,
        title: body.title,
        priority: body.priority,
        parentId: body.parentId ?? null,
        done: false,
        createdAt: new Date().toISOString(),
      };
      tasks.push(task);
      return HttpResponse.json(task, { status: 201 });
    }),
    http.post('*/api/feedback', async ({ request }) => {
      const body = (await request.json()) as { message: string; email?: string };
      feedback.push(body);
      return HttpResponse.json({ id: feedback.length, ...body }, { status: 201 });
    }),
    http.patch('*/api/tasks/:id', async ({ params, request }) => {
      const body = (await request.json()) as { done?: boolean; title?: string };
      const task = tasks.find((t) => t.id === Number(params.id));
      if (!task) return HttpResponse.json({ errors: ['task not found'] }, { status: 404 });
      if (body.title !== undefined) task.title = body.title;
      if (body.done !== undefined) task.done = body.done;
      return HttpResponse.json(task);
    }),
    http.delete('*/api/tasks/:id', ({ params }) => {
      const id = Number(params.id);
      tasks = tasks.filter((t) => t.id !== id && t.parentId !== id);
      return new HttpResponse(null, { status: 204 });
    }),
  );

  return {
    server,
    feedback: () => feedback,
    reset() {
      feedback = [];
      tasks = [];
      nextId = 1;
    },
  };
}
