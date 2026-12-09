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

  it('returns 404 when deleting an unknown task', async () => {
    const res = await request(app).delete('/api/tasks/99');
    expect(res.status).toBe(404);
  });
});
