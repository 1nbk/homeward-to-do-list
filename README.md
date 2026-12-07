# ATF To-Do



A small, fast to-do list that runs entirely in the browser. Tasks are saved in `localStorage`, so there is no account, no backend and no database.

Live demo: https://homeward-to-do-list.vercel.app/

## Features

- Add, edit inline, complete and delete tasks
- Optional due date and priority (low, medium, high); overdue tasks are flagged
- Filter by All / Active / Completed, and search by title
- "Clear completed" and a count of tasks left
- Confirmation before anything is deleted
- Input validation: no empty or duplicate tasks, 200 character limit, no past due dates
- Tasks survive a page refresh
- Light and dark mode
- Responsive, keyboard friendly and screen-reader friendly

## Tech stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4
- Vitest and React Testing Library
- ESLint

## Running locally

Requires Node.js 24.15 or later.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## Testing

```bash
npm run test            # run all tests
npm run test:coverage   # with a coverage report
npm run lint            # ESLint
npm run build           # production build
```

## How it is built

- **Pure logic.** Task rules (`src/lib/tasks.ts`) and validation rules (`src/lib/validation.ts`) are pure functions, tested without rendering anything.
- **Storage.** A small store (`src/lib/taskStore.ts`) reads `localStorage` only in the browser, after the page has loaded, so server and client HTML always match. Damaged saved data is skipped instead of crashing the app.
- **Components.** `src/components/` holds the UI; `src/hooks/` connects it to the store.
- **Accessibility.** Labelled inputs, visible focus styles, errors announced to screen readers, and WCAG AA colour contrast in both themes.

## Limitations

Tasks live in one browser. They do not sync between devices, and clearing site data removes them.
