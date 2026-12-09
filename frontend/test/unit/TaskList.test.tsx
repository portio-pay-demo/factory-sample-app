import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskList } from '../../src/components/TaskList';
import { makeTask } from '../fixtures';

describe('TaskList', () => {
  it('shows an empty state', () => {
    render(<TaskList tasks={[]} onToggle={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('No tasks')).toBeInTheDocument();
  });

  it('shows a custom empty message', () => {
    render(
      <TaskList tasks={[]} emptyMessage="Nothing here" onToggle={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.queryByText('No tasks')).not.toBeInTheDocument();
  });

  it('renders tasks and forwards toggle/delete', async () => {
    const task = makeTask({ title: 'Review PR', done: true });
    const onToggle = vi.fn();
    const onDelete = vi.fn();
    render(<TaskList tasks={[task]} onToggle={onToggle} onDelete={onDelete} />);

    const checkbox = screen.getByRole('checkbox', { name: 'Review PR' });
    expect(checkbox).toBeChecked();

    await userEvent.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(task);

    await userEvent.click(screen.getByRole('button', { name: 'Delete Review PR' }));
    expect(onDelete).toHaveBeenCalledWith(task);
  });

  describe('editing', () => {
    const setup = (onEdit = vi.fn().mockResolvedValue(true)) => {
      const tasks = [makeTask({ id: 1, title: 'First' }), makeTask({ id: 2, title: 'Second' })];
      render(<TaskList tasks={tasks} onToggle={vi.fn()} onDelete={vi.fn()} onEdit={onEdit} />);
      return { tasks, onEdit };
    };

    it('shows a focused, prefilled input after clicking Edit', async () => {
      setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      const input = screen.getByRole('textbox');
      expect(input).toHaveValue('First');
      expect(input).toHaveFocus();
    });

    it('starts editing on double-click of the title', async () => {
      setup();
      await userEvent.dblClick(screen.getByText('First'));
      expect(screen.getByRole('textbox')).toHaveValue('First');
    });

    it('only lets one row be edited at a time', async () => {
      setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      await userEvent.click(screen.getByRole('button', { name: 'Edit Second' }));
      expect(screen.getAllByRole('textbox')).toHaveLength(1);
      expect(screen.getByRole('textbox')).toHaveValue('Second');
      expect(screen.getByText('First')).toBeInTheDocument();
    });

    it('saves the trimmed title with Enter', async () => {
      const { tasks, onEdit } = setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      await userEvent.clear(screen.getByRole('textbox'));
      await userEvent.type(screen.getByRole('textbox'), '  Renamed {Enter}');
      expect(onEdit).toHaveBeenCalledWith(tasks[0], 'Renamed');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('saves with the Save button', async () => {
      const { tasks, onEdit } = setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit Second' }));
      await userEvent.type(screen.getByRole('textbox'), '!');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(onEdit).toHaveBeenCalledWith(tasks[1], 'Second!');
    });

    it('discards changes with Escape and Cancel without calling onEdit', async () => {
      const { onEdit } = setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      await userEvent.type(screen.getByRole('textbox'), 'xyz{Escape}');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(screen.getByText('First')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      expect(screen.getByRole('textbox')).toHaveValue('First');
      await userEvent.type(screen.getByRole('textbox'), 'abc');
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(screen.getByText('First')).toBeInTheDocument();
      expect(onEdit).not.toHaveBeenCalled();
    });

    it('disables Save and ignores Enter for a blank title', async () => {
      const { onEdit } = setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      await userEvent.clear(screen.getByRole('textbox'));
      await userEvent.type(screen.getByRole('textbox'), '   {Enter}');
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
      expect(onEdit).not.toHaveBeenCalled();
      expect(screen.getByRole('textbox')).toBeInTheDocument();
    });

    it('limits the input to 200 characters', async () => {
      setup();
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      expect(screen.getByRole('textbox')).toHaveAttribute('maxlength', '200');
    });

    it('stays in edit mode when saving fails', async () => {
      setup(vi.fn().mockResolvedValue(false));
      await userEvent.click(screen.getByRole('button', { name: 'Edit First' }));
      await userEvent.type(screen.getByRole('textbox'), '!{Enter}');
      expect(screen.getByRole('textbox')).toHaveValue('First!');
    });
  });
});
