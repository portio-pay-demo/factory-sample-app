import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClearCompletedButton } from '../../src/components/ClearCompletedButton';

describe('ClearCompletedButton', () => {
  it('renders nothing when no tasks are done', () => {
    const { container } = render(<ClearCompletedButton count={0} onClear={() => {}} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the count in the label', () => {
    render(<ClearCompletedButton count={3} onClear={() => {}} />);
    expect(screen.getByRole('button', { name: 'Clear completed (3)' })).toBeInTheDocument();
  });

  it('calls onClear when clicked', async () => {
    const onClear = vi.fn();
    render(<ClearCompletedButton count={1} onClear={onClear} />);
    await userEvent.click(screen.getByRole('button', { name: 'Clear completed (1)' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
