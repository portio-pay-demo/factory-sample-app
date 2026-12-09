import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { InMemoryTaskRepository } from '../../src/tasks/memoryRepository.js';

// Route-level unit tests: HTTP layer with an in-memory repository, no database.
describe('task routes (in-memory)', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    app = createApp(new InMemoryTaskRepository());
  });

  it('returns 400 with validation errors', async () => {
    const res = await request(app).post('/api/tasks').send({ priority: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveLength(2);
  });

  it('returns 400 for a PATCH without a boolean done', async () => {
    const res = await request(app).patch('/api/tasks/1').send({ done: 'yes' });
    expect(res.status).toBe(400);
  });

  describe('PATCH title', () => {
    const create = async (title = 'Original') =>
      (await request(app).post('/api/tasks').send({ title, priority: 'high' })).body;

    it('updates and trims the title, keeping priority and done', async () => {
      const task = await create();
      await request(app).patch(`/api/tasks/${task.id}`).send({ done: true }).expect(200);
      const res = await request(app).patch(`/api/tasks/${task.id}`).send({ title: '  New  ' });
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: task.id, title: 'New', priority: 'high', done: true });
      const list = await request(app).get('/api/tasks');
      expect(list.body.tasks[0].title).toBe('New');
    });

    it.each([['   '], [''], ['x'.repeat(201)], [42]])('returns 400 for title %p', async (title) => {
      const task = await create();
      const res = await request(app).patch(`/api/tasks/${task.id}`).send({ title });
      expect(res.status).toBe(400);
      expect(res.body.errors).toHaveLength(1);
      const list = await request(app).get('/api/tasks');
      expect(list.body.tasks[0].title).toBe('Original');
    });

    it('returns 404 for an unknown id', async () => {
      await request(app).patch('/api/tasks/99').send({ title: 'x' }).expect(404);
    });

    it('returns 400 for an empty body', async () => {
      const task = await create();
      await request(app).patch(`/api/tasks/${task.id}`).send({}).expect(400);
    });

    it('still toggles done and 404s on unknown ids', async () => {
      const task = await create();
      const res = await request(app).patch(`/api/tasks/${task.id}`).send({ done: true });
      expect(res.body.done).toBe(true);
      await request(app).patch('/api/tasks/99').send({ done: true }).expect(404);
    });
  });

  describe('sub-tasks', () => {
    const create = async (body: Record<string, unknown>) =>
      (await request(app).post('/api/tasks').send(body)).body;

    it('creates a sub-task and returns it nested under its parent', async () => {
      const parent = await create({ title: 'Parent', priority: 'high' });
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'Child', parentId: parent.id });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ title: 'Child', parentId: parent.id });

      const list = await request(app).get('/api/tasks');
      expect(list.body.tasks).toHaveLength(1);
      expect(list.body.tasks[0].subtasks.map((t: { title: string }) => t.title)).toEqual(['Child']);
      expect(list.body.tasks[0].parentId).toBeNull();
    });

    it('counts top-level tasks only in the summary', async () => {
      const parent = await create({ title: 'Parent' });
      const child = await create({ title: 'Child', parentId: parent.id });
      await request(app).patch(`/api/tasks/${child.id}`).send({ done: true }).expect(200);
      const list = await request(app).get('/api/tasks');
      expect(list.body.summary).toEqual({ total: 1, done: 0, open: 1 });
      expect(list.body.tasks[0].subtasks[0].done).toBe(true);
    });

    it('returns 400 for a missing parent', async () => {
      const res = await request(app).post('/api/tasks').send({ title: 'Orphan', parentId: 99 });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(['parent task not found']);
    });

    it('returns 400 when the parent is itself a sub-task', async () => {
      const parent = await create({ title: 'Parent' });
      const child = await create({ title: 'Child', parentId: parent.id });
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'Grandchild', parentId: child.id });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual(['sub-tasks cannot have their own sub-tasks']);
    });

    it('deletes a sub-task on its own and all sub-tasks with their parent', async () => {
      const parent = await create({ title: 'Parent' });
      const a = await create({ title: 'A', parentId: parent.id });
      await create({ title: 'B', parentId: parent.id });

      await request(app).delete(`/api/tasks/${a.id}`).expect(204);
      let list = await request(app).get('/api/tasks');
      expect(list.body.tasks[0].subtasks).toHaveLength(1);

      await request(app).delete(`/api/tasks/${parent.id}`).expect(204);
      list = await request(app).get('/api/tasks');
      expect(list.body.tasks).toEqual([]);
      await request(app).patch('/api/tasks/3').send({ done: true }).expect(404);
    });
  });

  it('returns 404 when deleting an unknown task', async () => {
    const res = await request(app).delete('/api/tasks/99');
    expect(res.status).toBe(404);
  });
});
