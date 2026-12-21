import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { InMemoryFeedbackStore } from '../../src/feedback/memoryStore.js';
import { validateNewFeedback } from '../../src/feedback/validation.js';
import { InMemoryTaskRepository } from '../../src/tasks/memoryRepository.js';

describe('validateNewFeedback', () => {
  it('trims the message and email', () => {
    expect(validateNewFeedback({ message: '  Great app  ', email: ' a@b.io ' })).toEqual({
      ok: true,
      value: { message: 'Great app', email: 'a@b.io' },
    });
  });

  it('treats a blank email as omitted', () => {
    expect(validateNewFeedback({ message: 'hi', email: '' })).toEqual({
      ok: true,
      value: { message: 'hi' },
    });
  });

  it.each([[null], ['text'], [{}], [{ message: 42 }]])('rejects body %p', (body) => {
    expect(validateNewFeedback(body).ok).toBe(false);
  });

  it('rejects a message over 2000 characters', () => {
    const result = validateNewFeedback({ message: 'x'.repeat(2001) });
    expect(result).toEqual({ ok: false, errors: ['message must be at most 2000 characters'] });
  });

  it.each([['nope'], ['a@b'], [5]])('rejects email %p', (email) => {
    const result = validateNewFeedback({ message: 'hi', email });
    expect(result).toEqual({ ok: false, errors: ['email must be a valid email address'] });
  });
});

describe('POST /api/feedback', () => {
  let app: ReturnType<typeof createApp>;
  let store: InMemoryFeedbackStore;

  beforeEach(() => {
    store = new InMemoryFeedbackStore();
    app = createApp(new InMemoryTaskRepository(), store);
  });

  it('returns 201 and stores a valid entry', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .send({ message: ' Love it ', email: 'me@example.com' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, message: 'Love it', email: 'me@example.com' });
    expect(store.list()).toHaveLength(1);
  });

  it('accepts feedback without an email', async () => {
    const res = await request(app).post('/api/feedback').send({ message: 'Hello' });
    expect(res.status).toBe(201);
    expect(res.body.email).toBeUndefined();
  });

  it('returns 400 with errors for an invalid body and stores nothing', async () => {
    const res = await request(app)
      .post('/api/feedback')
      .send({ message: 'x'.repeat(2001), email: 'bad' });
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveLength(2);
    expect(store.list()).toEqual([]);
  });
});
