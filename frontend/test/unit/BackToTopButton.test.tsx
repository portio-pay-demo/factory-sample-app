import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BackToTopButton } from '../../src/components/BackToTopButton';

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
  });
}

describe('BackToTopButton', () => {
  afterEach(() => scrollTo(0));

  it('is hidden at the top of the page', () => {
    render(<BackToTopButton onClick={() => {}} />);
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { hidden: true })).toHaveAttribute('tabindex', '-1');
  });

  it('stays hidden at exactly 300px', () => {
    render(<BackToTopButton onClick={() => {}} />);
    scrollTo(300);
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
  });

  it('shows after scrolling past 300px and hides again at the top', () => {
    render(<BackToTopButton onClick={() => {}} />);
    scrollTo(301);
    const button = screen.getByRole('button', { name: 'Back to top' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('tabindex', '0');
    expect(button).toHaveClass('is-visible');
    scrollTo(0);
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
  });

  it('is visible right away when mounted already scrolled down', () => {
    scrollTo(800);
    render(<BackToTopButton onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Back to top' })).toBeInTheDocument();
  });

  it('calls onClick when clicked or activated with the keyboard', async () => {
    const onClick = vi.fn();
    render(<BackToTopButton onClick={onClick} />);
    scrollTo(500);
    await userEvent.click(screen.getByRole('button', { name: 'Back to top' }));
    screen.getByRole('button', { name: 'Back to top' }).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(onClick).toHaveBeenCalledTimes(3);
  });

  it('stops listening for scroll once unmounted', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<BackToTopButton onClick={() => {}} />);
    unmount();
    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
    remove.mockRestore();
  });
});
