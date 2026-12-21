import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FeedbackDialog } from '../../src/components/FeedbackDialog';

describe('FeedbackDialog', () => {
  it('is a labelled modal dialog with focus on the message field', () => {
    render(<FeedbackDialog onClose={vi.fn()} onSend={vi.fn()} />);
    const dialog = screen.getByRole('dialog', { name: 'Send feedback' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByLabelText('Message')).toHaveFocus();
  });

  it('tabs message → email → Send → Cancel and wraps focus inside the dialog', async () => {
    render(<FeedbackDialog onClose={vi.fn()} onSend={vi.fn()} />);
    await userEvent.tab();
    expect(screen.getByLabelText(/Email/)).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Send' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByLabelText('Message')).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('closes on Escape and on Cancel', async () => {
    const onClose = vi.fn();
    render(<FeedbackDialog onClose={onClose} onSend={vi.fn()} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('submits the trimmed message and email with Enter in the email field, then thanks the user', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<FeedbackDialog onClose={vi.fn()} onSend={onSend} />);
    await userEvent.type(screen.getByLabelText('Message'), '  Nice app  ');
    await userEvent.type(screen.getByLabelText(/Email/), ' me@example.com {Enter}');
    expect(onSend).toHaveBeenCalledWith({ message: 'Nice app', email: 'me@example.com' });
    expect(await screen.findByText('Thank you for your feedback!')).toBeInTheDocument();
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument();
  });

  it('omits an empty email', async () => {
    const onSend = vi.fn().mockResolvedValue(undefined);
    render(<FeedbackDialog onClose={vi.fn()} onSend={onSend} />);
    await userEvent.type(screen.getByLabelText('Message'), 'Hi');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledWith({ message: 'Hi' });
  });

  it('shows an inline error for an invalid email and does not submit', async () => {
    const onSend = vi.fn();
    render(<FeedbackDialog onClose={vi.fn()} onSend={onSend} />);
    await userEvent.type(screen.getByLabelText('Message'), 'Hi');
    await userEvent.type(screen.getByLabelText(/Email/), 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    const email = screen.getByLabelText(/Email/);
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Please enter a valid email address');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('shows a server error inline and keeps the input', async () => {
    const onSend = vi.fn().mockRejectedValue(new Error('boom'));
    render(<FeedbackDialog onClose={vi.fn()} onSend={onSend} />);
    await userEvent.type(screen.getByLabelText('Message'), 'Hi');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
    expect(screen.getByLabelText('Message')).toHaveValue('Hi');
  });
});
