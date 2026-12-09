import { render, screen } from '@testing-library/react';
import { EmptyState } from '../../src/components/EmptyState';

describe('EmptyState', () => {
  it('shows a heading and a help line pointing at the add-task input', () => {
    render(<EmptyState />);
    expect(screen.getByRole('heading', { name: 'No tasks yet' })).toBeInTheDocument();
    expect(
      screen.getByText('Add your first task using the Title field above.'),
    ).toBeInTheDocument();
  });
});
