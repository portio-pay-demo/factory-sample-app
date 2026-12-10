import type { Express } from 'express';
import { createApp } from '../backend/src/app.js';
import { InMemoryTaskRepository } from '../backend/src/tasks/memoryRepository.js';
import { seed } from '../backend/src/tasks/seed.js';

// Vercel runs this as a serverless function. It uses the in-memory demo repository,
// so data is sample data and is not shared between function instances.
let app: Promise<Express> | undefined;

async function init(): Promise<Express> {
  const repo = new InMemoryTaskRepository();
  await seed(repo);
  return createApp(repo);
}

export default async function handler(req: unknown, res: unknown) {
  app ??= init();
  return (await app)(req as never, res as never);
}
