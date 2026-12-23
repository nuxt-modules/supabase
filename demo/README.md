# Nuxt Supabase todo list

[Try it live](https://supabase-demo-gamma.vercel.app) · [Run locally](#setup) · [Module docs](https://supabase.nuxtjs.org)

Sign in with email or GitHub. Add a task in the [table editor](./app/pages/index.vue), then open **Server route** to see the same rows as JSON from [`GET /api/tasks`](./server/api/tasks.ts).

<a href="https://supabase-demo-gamma.vercel.app">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/demo.png">
    <img src="../docs/public/demo-light.png" width="710" alt="Supabase table editor with two of three tasks completed">
  </picture>
</a>

## Setup

The demo uses the local `@nuxtjs/supabase` module. From the repository root, install dependencies and prepare the module:

```bash
pnpm install
pnpm dev:prepare
```

### Create the tasks table

Create a [Supabase project](https://supabase.com/dashboard) and run this SQL in the SQL Editor. Row Level Security limits each signed-in user to their own tasks.

```sql
create table public.tasks (
  id serial primary key,
  created_at timestamptz not null default now(),
  "user" uuid not null references auth.users on delete cascade,
  title text,
  completed boolean default false
);

alter table public.tasks enable row level security;
grant select, insert, update, delete on public.tasks to authenticated;
grant usage on sequence public.tasks_id_seq to authenticated;

create policy "Manage own tasks" on public.tasks
  for all to authenticated
  using ((select auth.uid()) = "user")
  with check ((select auth.uid()) = "user");
```

### Connect the demo

Copy your project URL and publishable key from Supabase into `demo/.env`:

```dotenv
NUXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NUXT_PUBLIC_SUPABASE_KEY=<publishable-key>
```

Email sign-up works without GitHub. If email confirmation is enabled, confirm your address before signing in.

For GitHub sign-in, follow [Supabase’s GitHub OAuth guide](https://supabase.com/docs/guides/auth/social-login/auth-github). Use the Supabase callback URL in GitHub. In Supabase, add `http://localhost:3000/confirm` to **Authentication → URL Configuration → Redirect URLs**.

## Development

From the repository root, start the demo and open <http://localhost:3000>:

```bash
pnpm -C demo dev
```

## Production

Build the demo from the repository root:

```bash
pnpm -C demo build
```

For hosting options, see the [Nuxt deployment guide](https://nuxt.com/deploy).
