import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen } from '@testing-library/react';
import { PriorityBadge } from '../../src/components/PriorityBadge';
import { contrastRatio } from '../../src/lib/contrast';
import { PRIORITY_COLORS } from '../../src/lib/priority';

const css = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '../../src/styles.css'),
  'utf8',
);

function themeVars(selector: string): Record<string, string> {
  const start = css.indexOf(selector + ' {');
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]),
  );
}

const themes = {
  light: themeVars(':root'),
  dark: themeVars(":root[data-theme='dark']"),
};

describe('PriorityBadge', () => {
  it.each([
    ['low', 'Low'],
    ['medium', 'Medium'],
    ['high', 'High'],
  ] as const)('labels %s as %s', (priority, label) => {
    render(<PriorityBadge priority={priority} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('uses a distinct color for every priority', () => {
    const colors = Object.values(PRIORITY_COLORS);
    expect(new Set(colors).size).toBe(colors.length);
  });

  it.each(Object.entries(PRIORITY_COLORS))(
    'badge %s has white text at WCAG AA contrast (4.5:1)',
    (_priority, color) => {
      expect(contrastRatio('#ffffff', color)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe('placeholder and disabled styles', () => {
  it('placeholder text uses the muted colour at full opacity', () => {
    expect(css).toMatch(/::placeholder\s*{[^}]*color:\s*var\(--muted\);[^}]*opacity:\s*1;/);
  });

  it('disabled buttons are restyled with legible muted text', () => {
    expect(css).toMatch(
      /button:disabled[^{]*{[^}]*border-style:\s*dashed;[^}]*color:\s*var\(--muted\);/,
    );
    const disabledRules = [...css.matchAll(/([^{}]+){([^}]*)}/g)].filter(([, selector]) =>
      selector.includes(':disabled'),
    );
    expect(disabledRules.length).toBeGreaterThan(0);
    for (const [, , body] of disabledRules) expect(body).not.toMatch(/opacity/);
  });
});

describe.each(['light', 'dark'] as const)('%s theme contrast', (name) => {
  const vars = themes[name];

  it.each(['card', 'bg'])('text, muted text and links are 4.5:1 on %s', (surface) => {
    for (const fg of ['text', 'muted', 'link']) {
      expect(contrastRatio(vars[fg], vars[surface])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('button text is 4.5:1 on the button background', () => {
    expect(contrastRatio('#ffffff', vars['button-bg'])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['card', 'bg'])(
    'control borders, button borders and focus rings are 3:1 on %s',
    (surface) => {
      for (const fg of ['control-border', 'button-border', 'link']) {
        expect(contrastRatio(vars[fg], vars[surface])).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it('progress fill is 3:1 on the track and the card', () => {
    expect(contrastRatio(vars.accent, vars.border)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(vars.accent, vars.card)).toBeGreaterThanOrEqual(3);
  });
});
