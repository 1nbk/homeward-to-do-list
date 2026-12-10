-- homeward-todo: lists and items, each owned by one user.
--
-- Run this once in the Supabase SQL editor (or with `supabase db push`).
-- Every row carries the id of the user who owns it, and Row Level Security
-- makes sure a signed-in user can only read or change their own rows, whatever
-- request the browser sends.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),

  constraint lists_name_trimmed check (name = btrim(name)),
  constraint lists_name_length check (char_length(name) between 1 and 100),
  -- Lets items reference a list together with its owner (see below).
  constraint lists_id_user_id_key unique (id, user_id)
);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  title text not null,
  completed boolean not null default false,
  priority text not null default 'medium',
  due_date date,
  created_at timestamptz not null default now(),

  constraint items_title_trimmed check (title = btrim(title)),
  constraint items_title_length check (char_length(title) between 1 and 200),
  constraint items_priority_known check (priority in ('low', 'medium', 'high')),
  -- An item must belong to a list owned by the same user. Because the owner
  -- is part of the key, an item can never be placed in, or moved to, another
  -- user's list. Deleting a list deletes its items.
  constraint items_list_owner_fkey foreign key (list_id, user_id)
    references public.lists (id, user_id) on delete cascade
);

create index lists_user_id_idx on public.lists (user_id);
create index items_user_id_idx on public.items (user_id);
create index items_list_id_completed_idx on public.items (list_id, completed);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.lists enable row level security;
alter table public.items enable row level security;

-- Table privileges are granted explicitly here, because this project does not
-- grant API access to new tables automatically. Signed-in users get the four
-- operations the app needs; which rows they can touch is then decided by the
-- policies below.
grant select, insert, update, delete on public.lists, public.items to authenticated;

-- Signed-out requests use the `anon` role. It is granted nothing and has no
-- policies, so it can never see or change anything. The revoke makes that
-- true even on a project where new tables do get automatic grants.
revoke all on public.lists, public.items from anon;

-- Lists ---------------------------------------------------------------------

create policy "Users can read their own lists"
  on public.lists for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create their own lists"
  on public.lists for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their own lists"
  on public.lists for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own lists"
  on public.lists for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- Items ---------------------------------------------------------------------

create policy "Users can read their own items"
  on public.items for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Users can create their own items"
  on public.items for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users can update their own items"
  on public.items for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Users can delete their own items"
  on public.items for delete
  to authenticated
  using (user_id = (select auth.uid()));
