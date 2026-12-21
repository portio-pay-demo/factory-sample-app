import type { ValidationResult } from '../tasks/validation.js';
import type { NewFeedback } from './types.js';

export const MAX_MESSAGE_LENGTH = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateNewFeedback(body: unknown): ValidationResult<NewFeedback> {
  if (typeof body !== 'object' || body === null) {
    return { ok: false, errors: ['body must be an object'] };
  }
  const { message, email } = body as Record<string, unknown>;
  const errors: string[] = [];

  if (typeof message !== 'string') {
    errors.push('message must be a string');
  } else if (message.trim().length > MAX_MESSAGE_LENGTH) {
    errors.push(`message must be at most ${MAX_MESSAGE_LENGTH} characters`);
  }

  let cleanEmail: string | undefined;
  if (email !== undefined && email !== null && email !== '') {
    if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
      errors.push('email must be a valid email address');
    } else {
      cleanEmail = email.trim();
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  const value: NewFeedback = { message: (message as string).trim() };
  if (cleanEmail) value.email = cleanEmail;
  return { ok: true, value };
}
