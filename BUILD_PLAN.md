# Bloom — Build Plan

Source of truth: `bloom-planner-kiro-master-prompt (1)/bloom-planner-prompt/masterprompt.md` and the five images in its `images/` folder.

## Stack decisions

| Area | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router) + React + TypeScript strict | Required baseline; single codebase for web, PWA and TWA. |
| Styling | Tailwind CSS v4 with CSS-variable tokens in `src/styles/tokens.css` | Tokens centralised; Tailwind theme reads them. |
| UI primitives | Hand-written, accessible primitives (native `<dialog>`, buttons, inputs, segmented controls) | Avoids a default-template look and keeps dependencies small. |
| Data | Supabase Postgres + RLS, browser client for CRUD, SSR client for auth gating | RLS enforces ownership; `user_id` defaults to `auth.uid()` so the browser never chooses it. |
| Client cache | TanStack Query | Instant cross-widget updates (task done → dashboard count) with invalidation. |
| Dates | date-fns + date-fns-tz, all wall-clock maths in the profile time zone | Explicit time-zone handling (default `Asia/Kolkata`). |
| Money | Integer minor units (paise/cents) in `bigint` columns | No floating-point currency errors. |
| Markdown | react-markdown + remark-gfm | Journal and learning notes, checklists supported. |
| Animation | motion (Framer Motion) where it adds value; respects reduced motion | Restrained micro-interactions. |
| Push | Service worker + Web Push (VAPID) via `web-push` in a Node route handler | Private key stays server-side. |
| Scheduling | SQL function `generate_due_notifications()`; called by pg_cron (closed-app) and by the open client (in-app fallback); `/api/cron/dispatch` sends pushes, triggered by pg_cron + pg_net | Works on Vercel Hobby (no sub-daily Vercel Cron needed). |
| Tests | Vitest for pure calculation modules | Fast, no browser needed. |
| Android | Bubblewrap TWA config in `android/` + `/.well-known/assetlinks.json` route | Web app stays the single source of truth. |

## Module identity (from the references)

- App shell, Today, Tasks, Routines, College, Learning, Finance, Journal, Dog, Settings: image 1 (cream canvas, charcoal sidebar, lavender/peach/sage cards) with image 5's habit cards and scenic hero on Today.
- Calendar: image 3 (black panels, lime gradient header, mini month, Month/Week/Day/Year switcher, pastel blocks).
- Health: image 4 (soft blue/mint/lavender metric cards with rings and quick-log controls).
- Memories: image 2 (scrapbook board with pinned polaroids and stickers).

## Phases

1. Foundation: tokens, primitives, app shell + navigation, Supabase SSR auth, protected routes, migrations + RLS, setup screen when env is missing.
2. Today dashboard, Tasks, Calendar (Year/Month/Week/Day, recurrence, overlap layout, drag reschedule + form).
3. Routines (habits, month grid, streaks), College (terms, subjects, timetable, attendance, what-if, assignments, marks).
4. Health (water, sleep, workouts, steps), Learning (items + Markdown notes), Finance (transactions, budgets, savings goals, bills).
5. Memories (private uploads, gallery, timeline, collections, boards), Journal (mood, Markdown, autosave, local draft), Dog (profile, care actions, logs).
6. Notifications centre, reminders, Web Push, scheduled delivery, PWA manifest + service worker, TWA config.
7. Responsive/a11y polish, tests, lint/typecheck/build, README, `.env.example`, status report.

## Key rules encoded as pure, tested functions (`src/lib/calculations`)

- Attendance: attended / counted held; cancelled excluded; unmarked never absent; On Duty configurable; what-if classes needed.
- Habits: scheduled-days-only progress, streaks that ignore unscheduled days and do not penalise today until it is over.
- Finance: monthly totals in minor units; savings contributions separate from expenses.
- Water: sum of logs for a local date vs goal.
- Calendar recurrence expansion with until/count/exdates.
- Reminder dedupe keys.
- Time-zone-aware local date boundaries.
