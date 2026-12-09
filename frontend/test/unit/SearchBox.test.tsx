import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchBox } from '../../src/components/SearchBox';

describe('SearchBox', () => {
  it('renders a labelled search input with the given value', () => {
    render(<SearchBox value="milk" onChange={() => {}} />);
    expect(screen.getByRole('searchbox', { name: 'Search tasks' })).toHaveValue('milk');
  });

  it('reports every change', async () => {
    const onChange = vi.fn();
    render(<SearchBox value="" onChange={onChange} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'ab');
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, 'a');
    expect(onChange).toHaveBeenNthCalledWith(2, 'b');
  });
});
