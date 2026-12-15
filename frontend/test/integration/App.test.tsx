import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { App } from '../../src/App';
import { createFakeBackend } from './server';

// Full App + real fetch client, with the network stubbed by MSW.
const backend = createFakeBackend();

beforeAll(() => {
  // jsdom has no origin for relative URLs; give fetch one.
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
    realFetch(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init),
  );
  backend.server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  backend.server.resetHandlers();
  backend.reset();
});
afterAll(() => {
  backend.server.close();
  vi.unstubAllGlobals();
});

async function addTask(title: string) {
  await userEvent.type(screen.getByLabelText('Title'), title);
  await userEvent.click(screen.getByRole('button', { name: 'Add task' }));
  await screen.findByText(title);
}

describe('App', () => {
  it('shows a personalized heading and document title', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: "Alex's Tasks" })).toBeInTheDocument();
    expect(document.title).toBe("Alex's Tasks");
    await screen.findByText('No tasks yet');
  });

  it('shows the greeting in the header before and after the list loads', async () => {
    render(<App />);
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Hello, simon')).toBeInTheDocument();
    await screen.findByText('No tasks yet');
    expect(within(header).getByText('Hello, simon')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: "Alex's Tasks" })).toBeInTheDocument();
  });

  it('falls back to "Tasks" when the user has no name', async () => {
    const user = await import('../../src/lib/user');
    const original = user.currentUser.name;
    user.currentUser.name = '';
    try {
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: 'Tasks' })).toBeInTheDocument();
      expect(document.title).toBe('Tasks');
      await screen.findByText('No tasks yet');
    } finally {
      user.currentUser.name = original;
    }
  });

  describe('editable list name', () => {
    const editButton = () => screen.getByRole('button', { name: 'Edit list name' });

    it('renames the list, updates the title and persists across reload', async () => {
      const { unmount } = render(<App />);
      await screen.findByText('No tasks yet');
      await userEvent.click(editButton());
      const input = screen.getByRole('textbox', { name: 'List name' });
      await userEvent.clear(input);
      await userEvent.type(input, '  Groceries  {Enter}');
      expect(screen.getByRole('heading', { level: 1, name: 'Groceries' })).toBeInTheDocument();
      expect(document.title).toBe('Groceries');
      expect(localStorage.getItem('listName')).toBe('Groceries');

      unmount();
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: 'Groceries' })).toBeInTheDocument();
      expect(document.title).toBe('Groceries');
      await screen.findByText('No tasks yet');
    });

    it('discards changes on Escape', async () => {
      render(<App />);
      await userEvent.click(editButton());
      await userEvent.type(screen.getByRole('textbox', { name: 'List name' }), 'xyz{Escape}');
      expect(screen.getByRole('heading', { level: 1, name: "Alex's Tasks" })).toBeInTheDocument();
      expect(document.title).toBe("Alex's Tasks");
      expect(localStorage.getItem('listName')).toBeNull();
      await screen.findByText('No tasks yet');
    });

    it('restores the default when saved empty', async () => {
      localStorage.setItem('listName', 'Groceries');
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: 'Groceries' })).toBeInTheDocument();
      await userEvent.click(editButton());
      await userEvent.clear(screen.getByRole('textbox', { name: 'List name' }));
      await userEvent.tab();
      expect(screen.getByRole('heading', { level: 1, name: "Alex's Tasks" })).toBeInTheDocument();
      expect(document.title).toBe("Alex's Tasks");
      expect(localStorage.getItem('listName')).toBeNull();
      await screen.findByText('No tasks yet');
    });
  });

  it('loads and shows an empty list', async () => {
    render(<App />);
    expect(await screen.findByText('No tasks yet')).toBeInTheDocument();
    expect(screen.getByLabelText('summary')).toHaveTextContent('0 open / 0 done');
    const filters = within(screen.getByRole('group', { name: 'filter' }));
    expect(filters.getByRole('button', { name: 'All (0)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Open (0)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Done (0)' })).toBeInTheDocument();
  });

  describe('empty state', () => {
    it('is not shown while loading, then appears once loaded with no tasks', async () => {
      render(<App />);
      expect(screen.getByText('Loading…')).toBeInTheDocument();
      expect(screen.queryByText('No tasks yet')).not.toBeInTheDocument();
      expect(await screen.findByRole('heading', { name: 'No tasks yet' })).toBeInTheDocument();
      expect(screen.getByText(/Add your first task using the Title field/)).toBeInTheDocument();
      expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
    });

    it('disappears when a task is added and returns when the last task is deleted', async () => {
      render(<App />);
      await screen.findByText('No tasks yet');
      await addTask('First task');
      expect(screen.queryByText('No tasks yet')).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Delete First task' }));
      expect(await screen.findByText('No tasks yet')).toBeInTheDocument();
    });

    it('is not shown when a filter hides existing tasks', async () => {
      render(<App />);
      await screen.findByText('No tasks yet');
      await addTask('Only open task');

      await userEvent.click(screen.getByRole('button', { name: 'Done (0)' }));
      expect(screen.getByText('No tasks match the "done" filter')).toBeInTheDocument();
      expect(screen.queryByText('No tasks yet')).not.toBeInTheDocument();
    });
  });

  it('creates, completes, filters and deletes tasks', async () => {
    render(<App />);
    await screen.findByText('No tasks yet');

    await addTask('Write integration tests');
    await addTask('Set up CI');
    expect(screen.getByLabelText('summary')).toHaveTextContent('2 open / 0 done');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Set up CI' }));
    expect(await screen.findByText('1 open / 1 done')).toBeInTheDocument();

    const filters = within(screen.getByRole('group', { name: 'filter' }));
    expect(filters.getByRole('button', { name: 'All (2)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Open (1)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Done (1)' })).toBeInTheDocument();

    await userEvent.click(filters.getByRole('button', { name: 'Done (1)' }));
    expect(filters.getByRole('button', { name: 'Done (1)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByText('Write integration tests')).not.toBeInTheDocument();
    expect(screen.getByText('Set up CI')).toBeInTheDocument();
    // counts do not change with the selected filter
    expect(filters.getByRole('button', { name: 'All (2)' })).toBeInTheDocument();
    expect(filters.getByRole('button', { name: 'Open (1)' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Set up CI' }));
    expect(await screen.findByText('No tasks match the "done" filter')).toBeInTheDocument();
    expect(screen.queryByText('No tasks yet')).not.toBeInTheDocument();

    await userEvent.click(filters.getByRole('button', { name: 'All (1)' }));
    expect(screen.getByText('Write integration tests')).toBeInTheDocument();
  });

  it('clears completed tasks and updates the list, summary and progress bar', async () => {
    const deleted: string[] = [];
    backend.server.events.on('request:start', ({ request }) => {
      if (request.method === 'DELETE')
        deleted.push(new URL(request.url).pathname.split('/').pop()!);
    });
    render(<App />);
    await screen.findByText('No tasks yet');
    await addTask('One');
    await addTask('Two');
    await addTask('Three');
    expect(screen.queryByRole('button', { name: /Clear completed/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'One' }));
    expect(await screen.findByRole('button', { name: 'Clear completed (1)' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Three' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Clear completed (2)' }));

    await screen.findByText('1 open / 0 done');
    expect(deleted.sort()).toEqual(['1', '3']);
    expect(screen.queryByText('One')).not.toBeInTheDocument();
    expect(screen.queryByText('Three')).not.toBeInTheDocument();
    expect(screen.getByText('Two')).toBeInTheDocument();
    expect(screen.getByText('0 of 1 done (0%)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Clear completed/ })).not.toBeInTheDocument();
  });

  it('shows the error and refetches when clearing completed tasks fails', async () => {
    backend.server.use(
      http.delete('*/api/tasks/:id', () =>
        HttpResponse.json({ errors: ['cannot delete'] }, { status: 500 }),
      ),
    );
    render(<App />);
    await screen.findByText('No tasks yet');
    await addTask('One');
    await userEvent.click(screen.getByRole('checkbox', { name: 'One' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Clear completed (1)' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('One')).toBeInTheDocument();
  });

  it('adds, toggles, collapses and deletes sub-tasks', async () => {
    render(<App />);
    await screen.findByText('No tasks yet');
    await addTask('Ship release');

    await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Ship release' }));
    await userEvent.type(
      screen.getByRole('textbox', { name: /New subtask/ }),
      'Write notes{Enter}',
    );
    expect(await screen.findByText('Write notes')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add subtask to Ship release' }));
    await userEvent.type(screen.getByRole('textbox', { name: /New subtask/ }), 'Tag build{Enter}');
    expect(await screen.findByText('Tag build')).toBeInTheDocument();

    // sub-tasks are not counted in the summary
    expect(screen.getByLabelText('summary')).toHaveTextContent('1 open / 0 done');
    expect(screen.getByLabelText('Ship release subtasks done')).toHaveTextContent('0/2');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Write notes' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Ship release subtasks done')).toHaveTextContent('1/2'),
    );
    expect(screen.getByLabelText('summary')).toHaveTextContent('1 open / 0 done');

    const toggle = screen.getByRole('button', { name: 'Collapse subtasks of Ship release' });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Write notes')).not.toBeVisible();
    await userEvent.click(toggle);
    expect(screen.getByText('Write notes')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Delete Tag build' }));
    await waitFor(() => expect(screen.queryByText('Tag build')).not.toBeInTheDocument());
    expect(screen.getByLabelText('Ship release subtasks done')).toHaveTextContent('1/1');

    await userEvent.click(screen.getByRole('button', { name: 'Delete Ship release' }));
    expect(await screen.findByText('No tasks yet')).toBeInTheDocument();
    expect(screen.queryByText('Write notes')).not.toBeInTheDocument();
  });

  describe('search', () => {
    async function seed() {
      render(<App />);
      await screen.findByText('No tasks yet');
      await addTask('Buy Milk');
      await addTask('Walk the dog');
      await addTask('Oat milk latte');
      await userEvent.click(screen.getByRole('checkbox', { name: 'Oat milk latte' }));
      await screen.findByText('2 open / 1 done');
    }
    const box = () => screen.getByRole('searchbox', { name: 'Search tasks' });

    it('filters by title ignoring case and restores the list when cleared', async () => {
      await seed();
      await userEvent.type(box(), 'mILK');
      expect(screen.getByText('Buy Milk')).toBeInTheDocument();
      expect(screen.getByText('Oat milk latte')).toBeInTheDocument();
      expect(screen.queryByText('Walk the dog')).not.toBeInTheDocument();

      await userEvent.clear(box());
      expect(screen.getByText('Walk the dog')).toBeInTheDocument();
      expect(screen.getByText('Buy Milk')).toBeInTheDocument();
    });

    it('narrows the active filter', async () => {
      await seed();
      const filters = within(screen.getByRole('group', { name: 'filter' }));
      await userEvent.click(filters.getByRole('button', { name: 'Done (1)' }));
      await userEvent.type(box(), 'milk');
      expect(screen.getByText('Oat milk latte')).toBeInTheDocument();
      expect(screen.queryByText('Buy Milk')).not.toBeInTheDocument();
    });

    it('keeps the summary and filter counts and shows a no-match message', async () => {
      await seed();
      await userEvent.type(box(), 'zzz');
      expect(screen.getByText('No tasks match "zzz"')).toBeInTheDocument();
      expect(screen.getByLabelText('summary')).toHaveTextContent('2 open / 1 done');
      const filters = within(screen.getByRole('group', { name: 'filter' }));
      expect(filters.getByRole('button', { name: 'All (3)' })).toBeInTheDocument();
      expect(filters.getByRole('button', { name: 'Open (2)' })).toBeInTheDocument();
      expect(filters.getByRole('button', { name: 'Done (1)' })).toBeInTheDocument();

      await userEvent.clear(box());
      expect(screen.queryByText(/No tasks match/)).not.toBeInTheDocument();
    });
  });

  it('edits a task title inline', async () => {
    render(<App />);
    await screen.findByText('No tasks yet');
    await addTask('Write integration tests');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Write integration tests' }));
    await screen.findByText('0 open / 1 done');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Write integration tests' }));
    const input = screen.getByRole('textbox', { name: /Edit title/ });
    expect(input).toHaveFocus();
    await userEvent.clear(input);
    await userEvent.type(input, '  Write more tests{Enter}');

    expect(await screen.findByText('Write more tests')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Edit title/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Write integration tests')).not.toBeInTheDocument();
    // done state is unchanged
    expect(screen.getByRole('checkbox', { name: 'Write more tests' })).toBeChecked();
    expect(screen.getByLabelText('summary')).toHaveTextContent('0 open / 1 done');
  });

  it('discards an inline edit on Escape without sending a request', async () => {
    let patches = 0;
    backend.server.use(
      http.patch('*/api/tasks/:id', () => {
        patches++;
        return HttpResponse.json({}, { status: 500 });
      }),
    );
    render(<App />);
    await screen.findByText('No tasks yet');
    await addTask('Keep me');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Keep me' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Edit title/ }), ' changed{Escape}');

    expect(screen.getByText('Keep me')).toBeInTheDocument();
    expect(patches).toBe(0);
  });

  it('shows the API error and keeps editing when the rename is rejected', async () => {
    backend.server.use(
      http.patch('*/api/tasks/:id', () =>
        HttpResponse.json({ errors: ['title must be at most 200 characters'] }, { status: 400 }),
      ),
    );
    render(<App />);
    await screen.findByText('No tasks yet');
    await addTask('Original');

    await userEvent.click(screen.getByRole('button', { name: 'Edit Original' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Edit title/ }), '!{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent('title must be at most 200');
    expect(screen.getByRole('textbox', { name: /Edit title/ })).toHaveValue('Original!');
  });

  it('updates the progress bar after toggling a task', async () => {
    render(<App />);
    await screen.findByText('No tasks yet');
    expect(screen.getByText('0 of 0 done (0%)')).toBeInTheDocument();

    await addTask('Write integration tests');
    await addTask('Set up CI');
    expect(screen.getByText('0 of 2 done (0%)')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Set up CI' }));
    expect(await screen.findByText('1 of 2 done (50%)')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '2');
  });

  it('surfaces API errors', async () => {
    backend.server.use(
      http.post('*/api/tasks', () =>
        HttpResponse.json({ errors: ['title is required'] }, { status: 400 }),
      ),
    );
    render(<App />);
    await screen.findByText('No tasks yet');

    await userEvent.type(screen.getByLabelText('Title'), 'boom');
    await userEvent.click(screen.getByRole('button', { name: 'Add task' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('title is required');
  });

  describe('back to top', () => {
    // Not vi.unstubAllGlobals(): that would also drop the fetch stub from beforeAll.
    const originalMatchMedia = window.matchMedia;
    afterEach(() => {
      window.matchMedia = originalMatchMedia;
    });

    function stubScrollTo() {
      const scrollTo = vi.fn();
      window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
      return scrollTo;
    }

    it('shows a footer button while loading and once loaded', async () => {
      render(<App />);
      const footer = screen.getByRole('contentinfo');
      expect(within(footer).getByRole('button', { name: 'Back to top' })).toHaveAttribute(
        'type',
        'button',
      );
      await screen.findByText('No tasks yet');
      expect(within(footer).getByRole('button', { name: 'Back to top' })).toBeInTheDocument();
    });

    it('smoothly scrolls to the top when clicked', async () => {
      const scrollTo = stubScrollTo();
      render(<App />);
      await screen.findByText('No tasks yet');
      await userEvent.click(screen.getByRole('button', { name: 'Back to top' }));
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    it('works with the keyboard', async () => {
      const scrollTo = stubScrollTo();
      render(<App />);
      await screen.findByText('No tasks yet');
      screen.getByRole('button', { name: 'Back to top' }).focus();
      await userEvent.keyboard('{Enter}');
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    it('jumps instantly when the user prefers reduced motion', async () => {
      const scrollTo = stubScrollTo();
      window.matchMedia = ((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
      })) as unknown as typeof window.matchMedia;
      render(<App />);
      await screen.findByText('No tasks yet');
      await userEvent.click(screen.getByRole('button', { name: 'Back to top' }));
      expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    });
  });

  describe('contact support link', () => {
    it('is in the footer while loading and once loaded', async () => {
      render(<App />);
      const footer = screen.getByRole('contentinfo');
      const link = within(footer).getByRole('link', { name: 'Contact support' });
      expect(link).toHaveAttribute('href', 'https://docs.port.io');
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
      expect(link.getAttribute('rel')).toContain('noreferrer');
      await screen.findByText('No tasks yet');
      expect(within(footer).getByRole('link', { name: 'Contact support' })).toBeInTheDocument();
    });

    it('is reachable with the keyboard after Back to top', async () => {
      render(<App />);
      await screen.findByText('No tasks yet');
      screen.getByRole('button', { name: 'Back to top' }).focus();
      await userEvent.tab();
      expect(screen.getByRole('link', { name: 'Contact support' })).toHaveFocus();
    });
  });

  describe('theme', () => {
    it('toggles dark mode and remembers the choice across reloads', async () => {
      const { unmount } = render(<App />);
      const toggle = await screen.findByRole('button', { name: /light mode/i });
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
      expect(toggle).toHaveTextContent('Light mode');
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');

      await userEvent.click(toggle);
      expect(toggle).toHaveAccessibleName(/dark mode/i);
      expect(toggle).toHaveAttribute('aria-pressed', 'true');
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
      expect(localStorage.getItem('theme')).toBe('dark');

      unmount();
      delete document.documentElement.dataset.theme;
      render(<App />);
      const reloaded = await screen.findByRole('button', { name: /dark mode/i });
      expect(reloaded).toHaveAttribute('aria-pressed', 'true');
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

      await userEvent.click(reloaded);
      expect(reloaded).toHaveAccessibleName(/light mode/i);
      expect(reloaded).toHaveAttribute('aria-pressed', 'false');
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');
      expect(localStorage.getItem('theme')).toBe('light');
    });

    it('shows a sun in light mode and a moon in dark mode, and toggles by keyboard', async () => {
      render(<App />);
      const toggle = await screen.findByRole('button', { name: /light mode/i });
      expect(toggle.querySelector('svg[data-icon="sun"]')).toHaveAttribute('aria-hidden', 'true');
      expect(toggle.querySelector('svg[data-icon="moon"]')).toBeNull();

      toggle.focus();
      await userEvent.keyboard('{Enter}');
      expect(toggle).toHaveAccessibleName(/dark mode/i);
      expect(toggle.querySelector('svg[data-icon="moon"]')).toHaveAttribute('aria-hidden', 'true');
      expect(toggle.querySelector('svg[data-icon="sun"]')).toBeNull();

      await userEvent.keyboard(' ');
      expect(toggle).toHaveAccessibleName(/light mode/i);
      expect(toggle.querySelector('svg[data-icon="sun"]')).not.toBeNull();
    });

    it('follows prefers-color-scheme when nothing is saved', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: query === '(prefers-color-scheme: dark)',
      }));
      try {
        render(<App />);
        const toggle = await screen.findByRole('button', { name: /dark mode/i });
        expect(toggle).toHaveAttribute('aria-pressed', 'true');
        expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});
