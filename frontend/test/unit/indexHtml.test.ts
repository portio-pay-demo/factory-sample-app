import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { THEME_STORAGE_KEY } from '../../src/lib/theme';

const html = readFileSync(resolve(__dirname, '../../index.html'), 'utf8');
const inline = /<script>([\s\S]*?)<\/script>/.exec(html);

const originalMatchMedia = window.matchMedia;

function runInlineScript() {
  new Function(inline![1])();
}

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

describe('index.html early theme script', () => {
  it('is an inline script in <head> before the module script', () => {
    expect(inline).not.toBeNull();
    const headEnd = html.indexOf('</head>');
    const inlineAt = html.indexOf(inline![0]);
    const moduleAt = html.indexOf('<script type="module"');
    expect(inlineAt).toBeGreaterThan(html.indexOf('<head>'));
    expect(inlineAt).toBeLessThan(headEnd);
    expect(moduleAt).toBeGreaterThan(inlineAt);
  });

  it('sets data-theme="dark" from a saved "dark"', () => {
    stubOsDark(false);
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    runInlineScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('sets data-theme="light" from a saved "light" even when the OS prefers dark', () => {
    stubOsDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    runInlineScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('follows the OS when nothing valid is saved', () => {
    stubOsDark(true);
    runInlineScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    localStorage.setItem(THEME_STORAGE_KEY, 'purple');
    stubOsDark(false);
    runInlineScript();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('does not throw and falls back to the OS when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    stubOsDark(true);
    expect(runInlineScript).not.toThrow();
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('falls back to light when matchMedia is missing', () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia;
    expect(runInlineScript).not.toThrow();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });
});
