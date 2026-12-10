# homeward-todo

A to-do app with accounts. Sign up, create as many named lists as you like, and tick items off. Everything is saved to your account, so your lists are there when you log in from another device, and nobody else can see them.

Live demo: https://homeward-to-do-list.vercel.app/

## Test account

Use this account to try the app without signing up:

- Email: `REPLACE_WITH_TEST_EMAIL`
- Password: `REPLACE_WITH_TEST_PASSWORD`

## What was built

**Accounts**

- Sign up and log in with email and password; log out
- The session is kept in cookies, so it survives a page refresh until you log out or it expires
- Signed-out visitors are redirected to `/login` on the server and never receive any list data
- Clear messages for empty fields, an invalid email, a password under 8 characters, wrong credentials, an email that is already registered, a password Supabase considers too weak, and too many attempts

**Lists**

- Create a named list, rename it inline, and delete it (with a confirmation)
- Each list shows how many of its items are still open
- You only ever see your own lists

**Items**

- Add, edit, mark done and not done, and delete (with a confirmation)
- Done items are struck through and moved to the bottom of the list
- Optional due date and priority (low, medium, high); overdue items are highlighted
- Filter by All / Open / Done, search by text, and "Clear completed"
- Validation: no empty items, no duplicate of an open item in the same list, 200 character limit, no past due dates

**Throughout**

- Changes appear instantly and are saved in the background; if a save fails the change is undone and you are told why, with a "Try again" button
- Every rule is checked in the browser and again on the server
- Works on a phone and on a desktop, with light and dark mode
- Keyboard friendly and screen-reader friendly

## Stack and hosting

- [Next.js 16](https://nextjs.org) (App Router, Server Components, Server Actions), React 19, TypeScript
- [Tailwind CSS 4](https://tailwindcss.com)
- [Supabase](https://supabase.com) for authentication and the Postgres database, through `@supabase/ssr` with cookie-based sessions
- Vitest and React Testing Library; ESLint
- GitHub Actions runs lint, typecheck, tests and a production build on every push and pull request
- Hosted on [Vercel](https://vercel.com)

## Supabase setup

You need a free Supabase project. This takes about five minutes.

1. **Create a project** at <https://supabase.com/dashboard>. Pick any name, region and database password.
2. **Run the migration.** Open **SQL Editor**, choose **New query**, paste the whole of [`supabase/migrations/20261210000000_lists_and_items.sql`](supabase/migrations/20261210000000_lists_and_items.sql) and press **Run**. It creates the `lists` and `items` tables, their constraints and the Row Level Security policies.

   If you use the Supabase CLI you can run `supabase link` and then `supabase db push` instead.
3. **Turn off email confirmation**, so a new user is signed in straight after signing up. Go to **Authentication > Sign In / Providers > Email**, switch off **Confirm email** and save.

   (The app also works with confirmation left on: after signing up, the user is asked to confirm their email and then log in.)
4. **Copy the project's keys.** Go to **Project Settings > API** (or the **Connect** button) and copy the **Project URL** and the **anon / public** key. Do not copy the `service_role` key; the app never uses it.
5. **Check it worked.** In **Table Editor** you should see `lists` and `items`, each marked as having RLS enabled.

## Environment variables

| Name | What it is |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL, e.g. `https://abcdefgh.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon (public) key |

- Locally they live in `.env.local`, which is gitignored. [`.env.example`](.env.example) shows the format with placeholder values.
- On Vercel, add both under **Project Settings > Environment Variables** and redeploy.
- The anon key is safe to expose: on its own it can read nothing, because every table is protected by Row Level Security. The **service-role key is never used** and must not be added.

## Running locally

Requires Node.js 24.15 or later.

```bash
npm install
cp .env.example .env.local   # then put your own two values in .env.local
npm run dev
```

Open <http://localhost:3000>. You will be sent to the log in page; choose "Create an account" to sign up.

## Testing

```bash
npm run lint            # ESLint
npm run typecheck       # TypeScript
npm run test            # all tests
npm run test:coverage   # tests with a coverage report
npm run build           # production build
```

None of these need Supabase credentials. The tests replace the Supabase client and the Server Actions with fakes (`src/test/fakeSupabase.ts`), and the build only reads the environment variables when a page is actually requested.

Row Level Security runs inside the database, so it is checked by hand rather than by the mocked tests:

1. Sign up as user A and create a list. Copy the list's URL (`/lists/<id>`).
2. Log out, sign up as user B and open that URL. You should see "We couldn't find that page".
3. Log out and open the URL again. You should be sent to `/login`.

## How it is built

**Data and security**

- **Schema.** `lists` and `items` each have a `user_id` that references `auth.users` with `ON DELETE CASCADE`. An item references its list *together with* the list's owner, so the database itself refuses an item placed in someone else's list, and deleting a list deletes its items.
- **Row Level Security.** Both tables have separate select, insert, update and delete policies that only allow rows where `user_id` is the signed-in user. Signed-out requests have no access at all. This holds even if someone crafts their own requests with the anon key.
- **Three layers of protection.** `src/proxy.ts` redirects signed-out visitors before a page renders; every page and Server Action then verifies the user with Supabase again (`src/lib/auth.ts`); and Row Level Security has the final say on every query.
- **Server Actions** (`src/app/actions/`) do all the writing. Each one checks the user, validates the input again with the same rules the forms use, and only then queries the database. Logging out is a form POST, not a link.

**Code layout**

- `src/lib/validation.ts` and `src/lib/tasks.ts` hold every rule as pure functions, shared by the browser and the server and tested without rendering anything.
- `src/lib/supabase/` holds the only code that reads the environment variables and creates Supabase clients.
- `src/lib/data.ts` reads lists and items; `src/app/` holds the pages; `src/components/` holds the UI.
- `src/hooks/useSyncedList.ts` shows a change immediately, saves it in the background and undoes it if the save fails.
- In the code an item is called a `Task` (the components are `TaskItem`, `TaskForm` and so on); everything the user reads says "item".

**Accessibility.** Labelled inputs, visible focus styles, errors announced to screen readers, focus managed around dialogs and inline editors, and WCAG AA colour contrast in both themes.

## Known issues

- **No password reset or email change.** If you forget your password there is no "forgot password" flow yet.
- **No live sync between tabs or devices.** Changes made elsewhere appear when you reload the page or navigate back to it, not instantly.
- **Tasks from the earlier version are not imported.** The first version of this app saved tasks in the browser's `localStorage`; those tasks are not moved into your account.
- **Past due dates are checked slightly more loosely on the server.** The server does not know your time zone, so it accepts a due date of "yesterday" by its own clock. The form in the browser applies the exact rule.
- **A list opened in the instant after creating it may show "not found".** The new list appears immediately but takes a moment to save; opening it within that moment can miss. Going back and opening it again works.
- **Duplicate checks can be beaten by two tabs at once.** Adding the same item from two tabs at the same moment can create two open items with the same text.
- **Row Level Security is verified by hand** (see Testing), not by an automated test against a real database.
- **Lists are not paginated.** Very large lists (many hundreds of items) load in one go.
- The light/dark preference is still stored in the browser, not in your account.
