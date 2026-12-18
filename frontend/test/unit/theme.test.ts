import { applyTheme, getInitialTheme, saveTheme, THEME_STORAGE_KEY } from '../../src/lib/theme';

const originalMatchMedia = window.matchMedia;

function stubOsDark(dark: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: dark && query === '(prefers-color-scheme: dark)',
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  window.matchMedia = originalMatchMedia;
  vi.restoreAllMocks();
});

describe('getInitialTheme', () => {
  it('returns the saved light theme even when the OS prefers dark', () => {
    stubOsDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(getInitialTheme()).toBe('light');
  });

  it('returns the saved dark theme even when the OS prefers light', () => {
    stubOsDark(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(getInitialTheme()).toBe('dark');
  });

  it('ignores an invalid saved value and uses the OS preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    stubOsDark(true);
    expect(getInitialTheme()).toBe('dark');
    stubOsDark(false);
    expect(getInitialTheme()).toBe('light');
  });

  it('uses dark when nothing is saved and the OS prefers dark', () => {
    stubOsDark(true);
    expect(getInitialTheme()).toBe('dark');
  });

  it('uses light when nothing is saved and the OS prefers light', () => {
    stubOsDark(false);
    expect(getInitialTheme()).toBe('light');
  });

  it('uses light when matchMedia is not available', () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(getInitialTheme()).toBe('light');
  });

  it('falls back to the OS preference when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    stubOsDark(true);
    expect(getInitialTheme()).toBe('dark');
    stubOsDark(false);
    expect(getInitialTheme()).toBe('light');
  });
});

describe('saveTheme', () => {
  it('stores the theme under the "theme" key', () => {
    saveTheme('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    saveTheme('light');
    expect(localStorage.getItem('theme')).toBe('light');
  });

  it('does not throw when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => saveTheme('dark')).not.toThrow();
  });
});

describe('applyTheme', () => {
  it('sets data-theme on the root element', () => {
    applyTheme('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    applyTheme('light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });
});
