# Todo list example using Supabase and Nuxt

[![n3-supabase-demo](https://supabase-demo-gamma.vercel.app/demo.png)](https://supabase-demo-gamma.vercel.app)

Live demo: https://supabase-demo-gamma.vercel.app

Sign in with email or GitHub to manage tasks in a Supabase table editor view, or inspect the same rows from a server route using `serverSupabaseClient`. Database actions play short sounds that you can mute in the footer.

- Frontend:
  - [Nuxt](https://nuxt.com/)
  - [Nuxt UI](https://ui.nuxt.com/) with a Supabase Studio theme
  - [`@nuxtjs/supabase`](https://github.com/nuxt-modules/supabase) for authentication and client queries
- Backend:
  - [Supabase](https://supabase.com/dashboard) for hosted Postgres and Auth

## Setup

Make sure to install the dependencies

```bash
pnpm i
```

### Supabase Setup

Create a project on [Supabase](https://supabase.com).

In your Supabase project, make sure to create the `tasks` table with the following fields:

![tasks_table](https://user-images.githubusercontent.com/7290030/159882068-c88b96da-6e2f-4d9b-8523-4a4270b1b05e.png)

You can run the following query to create the `tasks` table in your SQL Editor:

```sql
CREATE TABLE tasks (
  id SERIAL PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  "user" UUID NOT NULL,
  title TEXT,
  completed BOOLEAN DEFAULT FALSE
);
```

Go to your supabase project settings, API section and get the project API key and url and fill the `.env` with them:

```
NUXT_PUBLIC_SUPABASE_URL="https://example.supabase.co"
NUXT_PUBLIC_SUPABASE_KEY="<your_key>"
```

### GitHub Oauth Setup

Create a GitHub Oauth Application on https://github.com/settings/applications/new

Grant read access to Email addresses under User Permissions

With homepage url being http://localhost:3000

For the callback url, please refer to https://supabase.com/docs/guides/auth/auth-github#find-your-callback-url

Then, enable the GitHub Oauth Provider in your Supabase project (Authentication -> Settings):

![oauth_github](https://user-images.githubusercontent.com/904724/160397056-53099b19-1673-402d-86a2-4c18618a6ab3.png)


## Development

Start the development server on http://localhost:3000

```bash
pnpm dev
```

## Production

Build the application for production:

```bash
pnpm build
```

Checkout the [deployment documentation](https://nuxt.com/deploy).
