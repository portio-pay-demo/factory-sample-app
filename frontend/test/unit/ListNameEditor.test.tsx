import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ListNameEditor } from '../../src/components/ListNameEditor';

describe('ListNameEditor', () => {
  it('shows the name as a heading with a labelled edit button', () => {
    render(<ListNameEditor name="Groceries" onSave={() => {}} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Groceries' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit list name' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('opens a focused, prefilled input when the edit button is clicked', async () => {
    render(<ListNameEditor name="Groceries" onSave={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit list name' }));
    const input = screen.getByRole('textbox', { name: 'List name' });
    expect(input).toHaveValue('Groceries');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('saves on Enter', async () => {
    const onSave = vi.fn();
    render(<ListNameEditor name="Groceries" onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit list name' }));
    await userEvent.clear(screen.getByRole('textbox', { name: 'List name' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'List name' }), 'Work{Enter}');
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('Work');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('saves on blur', async () => {
    const onSave = vi.fn();
    render(<ListNameEditor name="Groceries" onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit list name' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'List name' }), '!');
    await userEvent.tab();
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith('Groceries!');
  });

  it('cancels on Escape without saving', async () => {
    const onSave = vi.fn();
    render(<ListNameEditor name="Groceries" onSave={onSave} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit list name' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'List name' }), 'xyz{Escape}');
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { level: 1, name: 'Groceries' })).toBeInTheDocument();
  });

  it('limits the input length to 60 characters', async () => {
    render(<ListNameEditor name="Groceries" onSave={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit list name' }));
    expect(screen.getByRole('textbox', { name: 'List name' })).toHaveAttribute('maxlength', '60');
  });
});
