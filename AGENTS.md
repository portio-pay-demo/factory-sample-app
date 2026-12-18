# Working on factory-sample-app

## Run the app

```bash
npm ci
npm run demo   # backend on :3000 (in-memory sample tasks, no database needed) + frontend on :5173
API_PORT=3100 npm run demo   # if port 3000 is taken
```

Open http://localhost:5173. The API is proxied under `/api`.

## Screenshots

To capture the UI, for example to show a bug before and after a fix:

```bash
npx -y playwright@1.49.1 install --with-deps chromium
npx -y playwright@1.49.1 screenshot --viewport-size=1280,800 --wait-for-timeout=1500 http://localhost:5173 screenshot.png
```

## UI changes (themes and accessibility)

The app has a light and a dark theme (`:root` and `:root[data-theme='dark']` in `frontend/src/styles.css`). Theme logic lives in `frontend/src/lib/theme.ts` and is duplicated in the early inline script in `frontend/index.html` (keep both in sync, including the dark page background and `--bg`).

- Use the CSS variables (`--text`, `--muted`, `--link`, `--button-bg`, `--control-border`, ...) instead of hard-coded colours, and check both themes. Set the dark theme for screenshots with `localStorage.setItem('theme', 'dark')` and reload.
- Contrast target is WCAG AA: 4.5:1 for text, 3:1 for borders, icons and focus rings. When you add or change a colour token, extend `frontend/test/unit/PriorityBadge.test.tsx` (it reads the tokens from `styles.css` and uses `src/lib/contrast.ts`).
- Check every state, not only the default view: placeholders, disabled buttons, focus rings (Tab through the page), done/edit/subtask-add rows and the empty search result.
- Check a narrow viewport (390x844) as well as 1280x800. Known issue: the card overflows horizontally at 390px wide.

## Checks

Every PR must pass the CI checks in `.github/workflows/ci.yml`. Run them locally before pushing:

```bash
npm run lint && npm run format:check && npm run typecheck && npm run test:unit
npm run test:integration -w frontend
```

Backend integration tests need Postgres (`npm run db:up`, then set `DATABASE_URL`).
