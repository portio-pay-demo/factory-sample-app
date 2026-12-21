import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskList } from '../../src/components/TaskList';
import { contrastRatio } from '../../src/lib/contrast';
import { makeTask, makeTaskWithSubtasks } from '../fixtures';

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
    const task = makeTaskWithSubtasks({ title: 'Review PR', done: true });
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
      const tasks = [
        makeTaskWithSubtasks({ id: 1, title: 'First' }),
        makeTaskWithSubtasks({ id: 2, title: 'Second' }),
      ];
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

  describe('sub-tasks', () => {
    const parent = makeTaskWithSubtasks({
      id: 1,
      title: 'Parent',
      subtasks: [
        makeTask({ id: 2, title: 'Child A', parentId: 1, done: true }),
        makeTask({ id: 3, title: 'Child B', parentId: 1 }),
      ],
    });

    it('renders sub-tasks with a done/total count and no priority badge of their own', () => {
      render(<TaskList tasks={[parent]} onToggle={vi.fn()} onDelete={vi.fn()} />);
      expect(screen.getByRole('checkbox', { name: 'Child A' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Child B' })).not.toBeChecked();
      expect(screen.getByRole('img', { name: 'Parent subtasks done, 1/2' })).toHaveTextContent(
        '1/2',
      );
      expect(screen.getAllByText('Medium')).toHaveLength(1);
    });

    it('forwards toggle and delete of a sub-task', async () => {
      const onToggle = vi.fn();
      const onDelete = vi.fn();
      render(<TaskList tasks={[parent]} onToggle={onToggle} onDelete={onDelete} />);
      await userEvent.click(screen.getByRole('checkbox', { name: 'Child B' }));
      expect(onToggle).toHaveBeenCalledWith(parent.subtasks[1]);
      await userEvent.click(screen.getByRole('button', { name: 'Delete Child A' }));
      expect(onDelete).toHaveBeenCalledWith(parent.subtasks[0]);
    });

    it('collapses and expands sub-tasks', async () => {
      render(<TaskList tasks={[parent]} onToggle={vi.fn()} onDelete={vi.fn()} />);
      const toggle = screen.getByRole('button', { name: 'Collapse subtasks of Parent' });
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Child A')).toBeVisible();

      await userEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Child A')).not.toBeVisible();
      expect(screen.queryByText('Child B')).not.toBeVisible();

      await userEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText('Child A')).toBeVisible();
    });

    it('has no collapse toggle or count without sub-tasks', () => {
      render(
        <TaskList
          tasks={[makeTaskWithSubtasks({ title: 'Solo' })]}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
        />,
      );
      expect(screen.queryByRole('button', { name: /subtasks of/ })).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/subtasks done/)).not.toBeInTheDocument();
    });

    it('adds a sub-task with Enter and trims the title', async () => {
      const onAddSubtask = vi.fn().mockResolvedValue(true);
      render(
        <TaskList
          tasks={[parent]}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
          onAddSubtask={onAddSubtask}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Parent' }));
      const input = screen.getByRole('textbox', { name: 'New subtask of Parent' });
      expect(input).toHaveFocus();
      await userEvent.type(input, '  New one {Enter}');
      expect(onAddSubtask).toHaveBeenCalledWith(parent, 'New one');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    });

    it('adds with the Add button, and disables it for a blank title', async () => {
      const onAddSubtask = vi.fn().mockResolvedValue(true);
      render(
        <TaskList
          tasks={[parent]}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
          onAddSubtask={onAddSubtask}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Parent' }));
      const add = screen.getByRole('button', { name: 'Add' });
      expect(add).toBeDisabled();
      await userEvent.type(screen.getByRole('textbox'), 'Via button');
      await userEvent.click(add);
      expect(onAddSubtask).toHaveBeenCalledWith(parent, 'Via button');
    });

    it('cancels adding with Escape without calling onAddSubtask', async () => {
      const onAddSubtask = vi.fn();
      render(
        <TaskList
          tasks={[parent]}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
          onAddSubtask={onAddSubtask}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Parent' }));
      await userEvent.type(screen.getByRole('textbox'), 'nope{Escape}');
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(onAddSubtask).not.toHaveBeenCalled();
    });

    it('keeps the input open when adding fails', async () => {
      render(
        <TaskList
          tasks={[parent]}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
          onAddSubtask={vi.fn().mockResolvedValue(false)}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Parent' }));
      await userEvent.type(screen.getByRole('textbox'), 'x{Enter}');
      expect(screen.getByRole('textbox')).toHaveValue('x');
    });

    it('expands a collapsed parent when adding a sub-task', async () => {
      render(
        <TaskList tasks={[parent]} onToggle={vi.fn()} onDelete={vi.fn()} onAddSubtask={vi.fn()} />,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Collapse subtasks of Parent' }));
      await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Parent' }));
      expect(screen.getByRole('textbox', { name: 'New subtask of Parent' })).toBeVisible();
    });
  });

  describe('accessibility', () => {
    const parent = makeTaskWithSubtasks({
      id: 1,
      title: 'Buy milk',
      subtasks: [
        makeTask({ id: 2, title: 'Oat', parentId: 1, done: true }),
        makeTask({ id: 3, title: 'Soy', parentId: 1 }),
        makeTask({ id: 4, title: 'Cow', parentId: 1 }),
      ],
    });
    const renderParent = () =>
      render(
        <TaskList
          tasks={[parent]}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
          onEdit={vi.fn()}
          onAddSubtask={vi.fn()}
        />,
      );

    it('gives every button and checkbox an accessible name', () => {
      renderParent();
      for (const name of [
        'Collapse subtasks of Buy milk',
        'Add subtask to Buy milk',
        'Edit Buy milk',
        'Delete Buy milk',
        'Delete Oat',
      ]) {
        expect(screen.getByRole('button', { name })).toBeInTheDocument();
      }
      for (const name of ['Buy milk', 'Oat', 'Soy', 'Cow']) {
        expect(screen.getByRole('checkbox', { name })).toBeInTheDocument();
      }
      for (const control of [
        ...screen.getAllByRole('button'),
        ...screen.getAllByRole('checkbox'),
      ]) {
        expect(control).toHaveAccessibleName();
      }
    });

    it('announces the subtask counter as an image with a label', () => {
      renderParent();
      const counter = screen.getByRole('img', { name: 'Buy milk subtasks done, 1/3' });
      expect(counter).toHaveTextContent('1/3');
    });

    it('gives edit inputs an accessible name', async () => {
      renderParent();
      await userEvent.click(screen.getByRole('button', { name: 'Edit Buy milk' }));
      expect(screen.getByRole('textbox', { name: 'Edit title of Buy milk' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Buy milk' }));
      expect(screen.getByRole('textbox', { name: 'New subtask of Buy milk' })).toBeInTheDocument();
    });

    it('makes the delete buttons non-submitting', () => {
      renderParent();
      for (const button of screen.getAllByRole('button', { name: /^Delete / })) {
        expect(button).toHaveAttribute('type', 'button');
      }
    });

    it('tabs through the row controls in order, with focus on each', async () => {
      renderParent();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Collapse subtasks of Buy milk' })).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByRole('checkbox', { name: 'Buy milk' })).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Add subtask to Buy milk' })).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Edit Buy milk' })).toHaveFocus();
      await userEvent.tab();
      expect(screen.getByRole('button', { name: 'Delete Buy milk' })).toHaveFocus();
    });

    it('keeps visible text inside the aria-label', () => {
      renderParent();
      expect(screen.getByRole('button', { name: /^Edit / })).toHaveTextContent('Edit');
      expect(screen.getByRole('button', { name: /^Add subtask to / })).toHaveTextContent(
        'Add subtask',
      );
    });

    describe('focus-visible style', () => {
      const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8');
      const themeVar = (block: string, name: string) =>
        new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)![1];
      const light = css.slice(css.indexOf(':root {'), css.indexOf(':root[data-theme'));
      const dark = css.slice(css.indexOf(":root[data-theme='dark']"));

      it('has an explicit 2px outline rule for task list controls using a theme variable', () => {
        expect(css).toMatch(
          /\.task-list :is\(input, button\):focus-visible\s*{[^}]*outline:\s*2px solid var\(--link\);[^}]*outline-offset:\s*2px;/,
        );
      });

      it.each([
        ['light', light],
        ['dark', dark],
      ])('outline colour is 3:1 on the card in the %s theme', (_name, block) => {
        expect(
          contrastRatio(themeVar(block, 'link'), themeVar(block, 'card')),
        ).toBeGreaterThanOrEqual(3);
      });
    });
  });
});
