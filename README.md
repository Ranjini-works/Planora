# Planora

A calm, private personal life planner: Today dashboard, Calendar (year/month/week/day), Tasks, Routines and habits, College (timetable, attendance, assignments, marks), Learning, Health, Finance, Memories (private photos and vision boards) and Journal.

Built with Next.js (App Router), TypeScript, Tailwind CSS and Supabase (Auth, Postgres with Row Level Security, private Storage). It installs as an app on iPhone, Android and Windows (PWA).

## Run locally

Requires Node.js 22+.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run build
npm start                    # http://localhost:3000
```

On Windows you can double-click `start-bloom.cmd`.

Checks: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

## Environment variables

See `.env.example`. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are required. `SUPABASE_SERVICE_ROLE_KEY` (server only) is needed for account deletion and scheduled push delivery. VAPID keys (`npx web-push generate-vapid-keys`) enable web push. Never commit real values.

## Database

Migrations live in `supabase/migrations`. Apply them to a project with the Supabase CLI:

```bash
npx supabase link --project-ref <ref>
npx supabase db push --remote
```

They create every table with owner-only RLS policies, the private `memories` and `avatars` storage buckets, and the reminder functions.

In Supabase → Authentication → URL Configuration, set the Site URL to your live domain and add `https://<your-domain>/**` to the redirect URLs.

## Deploy to Vercel (live website)

1. Import the GitHub repo at vercel.com/new (framework: Next.js, defaults are fine).
2. Add the environment variables from `.env.example` in Project Settings → Environment Variables. Set `NEXT_PUBLIC_APP_URL` to the Vercel URL.
3. Deploy, then add the Vercel URL to the Supabase Auth redirect URLs.

### Scheduled reminders (optional)

In-app reminders work whenever the app is open. For push notifications while the app is closed, call `/api/cron/dispatch` every 5 minutes with `Authorization: Bearer <CRON_SECRET>`, for example from Supabase `pg_cron` + `pg_net`:

```sql
select cron.schedule('planora-dispatch', '*/5 * * * *', $$
  select net.http_post(url := 'https://<your-domain>/api/cron/dispatch',
    headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'));
$$);
```

## Install as an app

The live (HTTPS) site is a Progressive Web App:

- **iPhone / iPad:** open the site in Safari → Share → **Add to Home Screen**. Push notifications on iOS 16.4+ work only from the home-screen app.
- **Android:** open in Chrome → menu → **Install app** (or **Add to Home screen**).
- **Windows / Mac:** open in Chrome or Edge → install icon in the address bar (or menu → **Apps → Install Planora**). It then appears in the Start menu and can be pinned to the taskbar.

## Project layout

```
src/app            routes (auth, app pages, API routes, PWA icons)
src/components     feature UI (calendar, tasks, routines, college, …)
src/lib            Supabase clients, data hooks, pure calculations (+ tests)
supabase/migrations SQL schema, RLS, storage, reminders
public             manifest, service worker
mobile             Expo app scaffold (future native iOS app)
```
