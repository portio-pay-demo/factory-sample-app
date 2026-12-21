import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { FeedbackInput } from '../types';

interface Props {
  onClose: () => void;
  onSend: (input: FeedbackInput) => Promise<void>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FOCUSABLE = 'textarea, input, button:not(:disabled)';

export function FeedbackDialog({ onClose, onSend }: Props) {
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string>();
  const [serverError, setServerError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const emailErrorId = useId();

  useEffect(() => {
    messageRef.current?.focus();
  }, []);

  useEffect(() => {
    if (sent) dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [sent]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address');
      return;
    }
    setEmailError(undefined);
    setServerError(undefined);
    setSending(true);
    try {
      await onSend({ message: message.trim(), ...(trimmedEmail ? { email: trimmedEmail } : {}) });
      setMessage('');
      setEmail('');
      setSent(true);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !dialogRef.current) return;
    const items = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="dialog-backdrop">
      <div
        ref={dialogRef}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={handleKeyDown}
      >
        <h2 id={titleId}>Send feedback</h2>
        {sent ? (
          <>
            <p role="status">Thank you for your feedback!</p>
            <div className="dialog-actions">
              <button type="button" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            aria-labelledby={titleId}
            className="dialog-form"
          >
            <label>
              Message
              <textarea
                ref={messageRef}
                rows={5}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
            <label>
              Email (optional)
              <input
                type="email"
                value={email}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? emailErrorId : undefined}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            {emailError && (
              <p id={emailErrorId} className="field-error">
                {emailError}
              </p>
            )}
            {serverError && (
              <p role="alert" className="field-error">
                {serverError}
              </p>
            )}
            <div className="dialog-actions">
              <button type="submit" disabled={sending}>
                Send
              </button>
              <button type="button" onClick={onClose}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
