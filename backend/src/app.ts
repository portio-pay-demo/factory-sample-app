import express, { type NextFunction, type Request, type Response } from 'express';
import { InMemoryFeedbackStore } from './feedback/memoryStore.js';
import { validateNewFeedback } from './feedback/validation.js';
import { nestTasks, summarize } from './tasks/service.js';
import type { TaskRepository } from './tasks/types.js';
import { parseId, validateNewTask, validateTitle } from './tasks/validation.js';

export function createApp(
  repo: TaskRepository,
  feedbackStore: InMemoryFeedbackStore = new InMemoryFeedbackStore(),
) {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/tasks', async (_req, res) => {
    const tasks = nestTasks(await repo.list());
    res.json({ tasks, summary: summarize(tasks) });
  });

  app.post('/api/tasks', async (req, res) => {
    const result = validateNewTask(req.body);
    if (!result.ok) {
      res.status(400).json({ errors: result.errors });
      return;
    }
    const { parentId } = result.value;
    if (parentId != null) {
      const parent = await repo.get(parentId);
      if (!parent) {
        res.status(400).json({ errors: ['parent task not found'] });
        return;
      }
      if (parent.parentId !== null) {
        res.status(400).json({ errors: ['sub-tasks cannot have their own sub-tasks'] });
        return;
      }
    }
    res.status(201).json(await repo.create(result.value));
  });

  app.patch('/api/tasks/:id', async (req, res) => {
    const id = parseId(req.params.id);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const hasTitle = 'title' in body;
    const hasDone = 'done' in body;
    if (id === undefined || (!hasTitle && typeof body.done !== 'boolean')) {
      res.status(400).json({ errors: ['a valid id and a "title" or boolean "done" are required'] });
      return;
    }
    if (hasDone && typeof body.done !== 'boolean') {
      res.status(400).json({ errors: ['"done" must be a boolean'] });
      return;
    }
    let title: string | undefined;
    if (hasTitle) {
      const result = validateTitle(body.title);
      if (!result.ok) {
        res.status(400).json({ errors: result.errors });
        return;
      }
      title = result.value;
    }
    let task = await repo.get(id);
    if (task && title !== undefined) task = await repo.updateTitle(id, title);
    if (task && typeof body.done === 'boolean') task = await repo.setDone(id, body.done);
    if (!task) {
      res.status(404).json({ errors: ['task not found'] });
      return;
    }
    res.json(task);
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    const id = parseId(req.params.id);
    if (id === undefined || !(await repo.remove(id))) {
      res.status(404).json({ errors: ['task not found'] });
      return;
    }
    res.status(204).end();
  });

  app.post('/api/feedback', (req, res) => {
    const result = validateNewFeedback(req.body);
    if (!result.ok) {
      res.status(400).json({ errors: result.errors });
      return;
    }
    res.status(201).json(feedbackStore.add(result.value));
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ errors: ['internal error'] });
  });

  return app;
}
