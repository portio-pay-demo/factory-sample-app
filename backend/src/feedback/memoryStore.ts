import type { Feedback, NewFeedback } from './types.js';

/** Feedback lives in memory only: it is lost when the server restarts. */
export class InMemoryFeedbackStore {
  private entries: Feedback[] = [];
  private nextId = 1;

  add(input: NewFeedback): Feedback {
    const entry: Feedback = { id: this.nextId++, ...input, createdAt: new Date().toISOString() };
    this.entries.push(entry);
    return entry;
  }

  list(): Feedback[] {
    return [...this.entries];
  }
}
