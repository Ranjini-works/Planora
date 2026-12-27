# MASTER BUILD PROMPT — BLOOM PERSONAL LIFE PLANNER

> **For:** Kiro + Claude Opus 5.5  
> **Project:** A premium, aesthetic, fully responsive personal life-planning web app, backed by Supabase, deployed on Vercel, with an installable PWA and an Android APK distribution path.  
> **Working product name:** Bloom (make the name easy to change in one central config file).

---

## 0. YOUR ROLE AND THE WAY YOU MUST WORK

Act as a world-class product designer, senior full-stack engineer, UX architect, database engineer, QA engineer, and technical lead. Build a real product, not a static UI concept.

I have provided five visual reference images in the `images/` folder beside this prompt. **Open and inspect every image before designing or coding.** These images are the visual source of truth for the look and feel. Use them throughout implementation and compare your screens against them.

### Non-negotiable working rules

1. Start by inspecting the existing repository, available tools, and all five files in `images/`. Do not ask me to upload the images again.
2. If a project already exists, understand it and extend it carefully. Do not destroy working code or replace the stack without a clear technical reason.
3. Create `BUILD_PLAN.md` and `IMPLEMENTATION_STATUS.md`, then immediately start implementation. Do not stop after writing a plan.
4. Build in complete, working feature slices. A button, menu, checkbox, calendar control, form, filter, upload, reminder, or navigation item must do what its label promises.
5. Do not create a fake frontend full of hardcoded demo data. Every important feature must read and write real Supabase-backed data. Use tasteful empty states when the user has not added data.
6. Do not leave dead links, `TODO` placeholders, nonfunctional buttons, fake charts, or pages that only look complete. If a feature cannot be completed because an external credential or platform tool is unavailable, implement the integration boundary, add the exact environment variables and setup instructions, and clearly identify the remaining external step.
7. Do not invent API keys, secrets, domains, accounts, college timetable data, personal information, or sample user records. Use placeholders in `.env.example`; let the user enter real data during onboarding.
8. Never expose Supabase service-role keys, VAPID private keys, signing keys, or other secrets in client code. Use server-side code or Supabase Edge Functions where required.
9. Use current, stable, mutually compatible package versions. Check the installed project and official package documentation before selecting or upgrading dependencies. Avoid unnecessary dependencies.
10. After every major feature slice, run linting, type checking, tests, and a production build where practical. Fix errors rather than hiding them.
11. Test responsive layouts at approximately 375px, 768px, 1024px, and 1440px widths. The app must feel intentionally designed at every size, not merely shrink to fit.
12. Be decisive. Make sensible product decisions where this prompt leaves details open. Do not block implementation with repeated clarification questions.
13. Prioritize correctness, accessibility, privacy, reliability, and a polished experience over adding flashy effects.
14. When finished, provide a concise implementation report: what works, what was tested, required environment variables, Supabase setup, Vercel deployment, and Android APK build steps. Be honest about anything that could not be executed in the current environment.

---

## 1. PRODUCT VISION

Build **Bloom**, a personal life operating system: one private place where I can plan my time, manage tasks, track daily habits, monitor college life, record health, manage money, save memories, care for my dog, and write a personal diary.

It should feel like a beautiful digital home: calm, warm, organised, personal, and delightful to open every day. The experience should combine the warm dashboard aesthetic in reference image 1 with the visual-board personality in image 2, the dark black-and-lime calendar in image 3, the health dashboard in image 4, and the scenic habit dashboard in image 5.

### Core product principles

- **Personal-first:** single-user experience initially, with proper user authentication and data isolation so it can safely support multiple accounts.
- **Fast daily use:** common actions such as ticking a habit, marking attendance, logging water, adding an expense, or recording dog care should take one or two taps.
- **Connected modules:** tasks, calendar events, assignments, routines, and reminders should work together rather than being separate disconnected pages.
- **Low-friction capture:** make it easy to add a task, note, photo, transaction, or diary entry without navigating through many screens.
- **Clear progress:** show monthly calendars, streaks, attendance percentages, savings progress, reading progress, and meaningful summaries.
- **Beautiful but usable:** the interface must remain readable, accessible, and quick. Do not sacrifice usability for decoration.
- **Private by default:** journals, memories, finances, health logs, and personal records are private to the authenticated user.

---

## 2. VISUAL REFERENCE GUIDE — FOLLOW THESE IMAGES

Use the uploaded files in `images/` as direct visual references. The numbered filenames below map to the upload order.

### Image 01 — `01-dashboard-good-morning-kylie.webp`
Use this as the **main dashboard design reference**:
- Dark charcoal vertical sidebar on desktop.
- Warm off-white / cream main canvas.
- Large “Good morning, [Name]” greeting with the name highlighted in muted lavender.
- Small rounded date pill above the greeting.
- Soft pastel summary cards in peach, sage, lavender, and cream.
- Rounded cards with thin borders, subtle shadows, and generous spacing.
- A weekly task panel, waiting-on-others panel, routines/habits panel, and a right-side calendar / today timeline area.
- A friendly dog / daily check-in module can inspire the pet-care widget.
- Maintain the calm, premium, editorial feel. Avoid a generic admin dashboard appearance.

### Image 02 — `02-vision-board-bloom.webp`
Use this as the **memories / vision-board inspiration**:
- A light, airy canvas with pinned photographs, stickers, short captions, and a scrapbook-like composition.
- Support multiple image uploads, image captions, dates, locations, tags, and separate boards/collections.
- A user should be able to create a personal visual board from their own uploaded photos.
- Make photo cards feel tactile and slightly varied, while keeping alignment and readability intentional.

### Image 03 — `03-calendar-black-green-week-view.webp`
This is the **primary calendar reference** and must be followed closely for calendar layout:
- Dark/black left navigation and calendar sidebar.
- High-contrast lime / yellow-green accent area around the calendar heading or selected date.
- Compact mini-month calendar in the left column.
- Calendar source/list filters and category labels in the sidebar.
- Main calendar with a clear Month / Week / Day switcher.
- Strong date header row, visible time labels, and soft pastel event blocks in the schedule grid.
- Rounded cards, clean spacing, and an easy-to-read time grid.
- Make the calendar feel focused, modern, and slightly more expressive than the rest of the app.

### Image 04 — `04-health-dashboard.webp`
Use this as the **health page reference**:
- A polished health overview with distinct metric cards.
- Water, sleep, weekly progress, steps, and workouts can be represented as separate cards.
- Use soft blue, mint, cream, and lavender surfaces with charts and progress rings.
- Add quick logging controls directly inside cards where suitable.
- Avoid medical claims or complicated health analytics. This is a personal habit and wellness tracker.

### Image 05 — `05-dashboard-habits-landscape.webp`
Use this as the **dashboard / daily-habit inspiration**:
- A calm scenic hero area with a welcoming greeting.
- Small progress badges and a “today's habits” region.
- Habit cards with friendly illustrations/icons, clear completion states, and visible streak/progress details.
- Bring a personal, uplifting, slightly playful feel into the daily experience without making it childish.

### How to combine the references

- The **overall application** should use image 1's warm cream, charcoal, lavender, peach, and sage design language.
- The **calendar page** should intentionally switch to image 3's darker interface with lime accents. It should still feel like part of the same product.
- The **health page** should use image 4's dashboard-card language.
- The **memories / vision board** should borrow image 2's photo collage language.
- The **home dashboard and habits** should blend images 1 and 5.
- Do not place all five aesthetics on every page. Give each module a coherent identity while preserving common typography, spacing, radii, iconography, and interaction patterns.

---

## 3. DESIGN SYSTEM

### Typography

Use this font stack throughout the application:

```css
font-family: Switzer, Inter, Helvetica, Arial, sans-serif;
```

Use the following as the base reference for medium/emphasised UI text:

```css
font-size: 16px;
font-weight: 600;
line-height: 24px;
```

The reference also includes `color: #fff`; apply white text on dark surfaces such as the charcoal sidebar or dark calendar panels only. **Do not make all application text white**, because the main canvas is light. Use a consistent type scale for page titles, card headings, labels, body text, and metadata. If a Switzer font file is not supplied, use the fallback stack; do not search for or redistribute unlicensed font files.

### Core colour tokens

Create CSS variables / design tokens rather than scattering hex values through components. Suggested starting palette (tune visually against the references):

```css
:root {
  --color-canvas: #F7F4EE;
  --color-surface: #FFFCF7;
  --color-surface-soft: #F0ECE3;
  --color-sidebar: #292622;
  --color-text: #292724;
  --color-text-muted: #827B75;
  --color-border: #E5DED4;
  --color-lavender: #E8DCEB;
  --color-lavender-strong: #A77E9B;
  --color-sage: #DCE8D8;
  --color-sage-strong: #5F936E;
  --color-peach: #F4E1D2;
  --color-butter: #F0EBCF;
  --color-blue-soft: #DDEAF0;
  --color-calendar-bg: #171817;
  --color-calendar-panel: #242524;
  --color-calendar-lime: #DDF477;
  --radius-card: 20px;
  --radius-control: 12px;
}
```

Use the palette as a foundation, not as a rigid limit. Keep pastel surfaces muted and sophisticated. Use strong colours for selected states, progress, and primary actions only.

### Layout and components

- Desktop: persistent dark sidebar; content area with a comfortable max width; dashboard can use a three-column composition similar to image 1.
- Tablet: collapsible sidebar or compact rail; cards reflow naturally into two columns.
- Mobile: compact top bar and accessible bottom navigation or slide-out menu; stack cards; use full-width forms and bottom sheets where appropriate.
- Use consistent rounded corners, subtle borders, restrained shadows, clear focus rings, and generous whitespace.
- Use Lucide icons or a consistent icon set. Do not mix random emoji and unrelated icon styles. Emoji may be used sparingly in personal content or habit labels.
- Use skeleton states for loading, meaningful empty states for new users, and toast/snackbar feedback for successful actions and errors.
- Add quality micro-interactions: hover lift, pressed states, checkbox animation, progress transitions, modal transitions, calendar navigation transitions, and subtle page transitions.
- Use Motion / Framer Motion only where it adds quality. Respect `prefers-reduced-motion` and avoid excessive animation.
- Use accessible labels, keyboard navigation, semantic HTML, visible focus indicators, and adequate colour contrast.

### Visual quality bar

The app should look like a polished premium product, not a default shadcn template. Customise every major page. Avoid huge empty panels, generic gradient blobs, overly saturated gradients, excessive glassmorphism, and random decorative charts. Use the references as actual visual direction.

---

## 4. INFORMATION ARCHITECTURE AND NAVIGATION

Create a consistent app shell with these primary navigation areas:

1. **Today** — home dashboard and daily overview.
2. **Calendar** — year, month, week, and day calendar views.
3. **Tasks** — to-do lists, priorities, projects, and waiting-on items.
4. **Routines** — habit and daily routine tracking.
5. **College** — timetable, attendance, subjects, assignments, and marks.
6. **Learning** — books, podcasts, articles, and notes.
7. **Health** — water, sleep, workouts, and wellness habits.
8. **Finance** — piggy bank, savings goals, expenses, income, and monthly budget.
9. **Memories** — photo timeline, places, tags, collections, and vision boards.
10. **Journal** — mood tracker and private daily Markdown diary.
11. **My Dog** — dog profile and daily care tracker.
12. **Settings** — profile, preferences, notifications, appearance, and data export.

Use grouped labels in the desktop sidebar, with a clear active state. On mobile, show the most-used destinations and make all other sections reachable through a “More” menu or navigation drawer. Do not hide key functionality on mobile.

Create a global quick-add interaction (for example a `+` button or keyboard shortcut) that can create a task, event, habit, assignment, expense, learning item, memory, or journal entry without making the user navigate through multiple pages.

---

## 5. PAGE-BY-PAGE PRODUCT REQUIREMENTS

### 5.1 Today — personal dashboard

The home dashboard should feel like opening a personal planner every morning.

Include:
- Time-aware greeting: “Good morning / afternoon / evening, [name]”.
- Current date with a date-picker shortcut.
- At-a-glance cards for today's events, open tasks, habits completed, and upcoming bills or deadlines.
- Today's timeline with calendar events and classes in chronological order.
- Today's priority tasks and a separate “Waiting on others” list.
- Today's habits / routines with one-tap completion.
- College overview: next class, attendance snapshot, and nearest assignment deadline.
- A compact water progress indicator and health quick-log.
- A dog-care widget showing the next care action and quick buttons such as Feed, Water, Walk, Play, and Pet.
- A small mood check-in prompt that opens the daily journal entry.
- A small monthly calendar / date navigator on larger screens.

Dashboard content must be derived from the user's real records. Allow the user to customise/reorder or hide selected dashboard widgets if practical. Do not overload the first screen; keep a clear visual hierarchy.

### 5.2 Calendar — YEAR / MONTH / WEEK / DAY

This is a major feature. Follow image 3's black-and-lime calendar layout closely.

Required features:
- Four views: **Year, Month, Week, Day**.
- Month/year navigation, Today button, previous/next controls, and date picker.
- Mini month calendar in the left panel on desktop.
- Calendar list/category filters (Personal, College, Health, Work, Reminders, and user-created categories).
- Month view with event indicators and readable event titles.
- Week view with a time grid, date header, all-day row, and event blocks.
- Day view with a detailed time grid and agenda.
- Year view with all 12 months and clear day/event indicators; clicking a month opens its month view.
- Create, edit, delete, duplicate, and colour-code events.
- Event title, description, category, start/end date and time, all-day option, location, optional link, recurrence, reminder, and completion/cancellation status.
- Drag-and-drop rescheduling in week/day views where stable and accessible. Provide a form-based alternative so drag/drop is never the only way to edit an event.
- Handle overlapping events visibly; do not silently hide one event behind another.
- Clicking a date opens its day details; clicking an event opens a detail/edit panel.
- Calendar items created from college classes or assignments should be recognisable as linked items and should not create duplicate records.
- Support keyboard and mobile interactions. On narrow screens, week/day views may scroll horizontally; never squeeze seven columns into unreadable widths.

Calendar design details:
- Dark sidebar / mini-calendar panel inspired by image 3.
- Main canvas with a lime-highlighted current-date/header region.
- Month / Week / Day / Year segmented control with clear selected state.
- Pastel event cards in lavender, blue, sage, peach, and neutral tones.
- Good time labels, subtle grid lines, clear current-time indicator, and sticky date/time headers where appropriate.

### 5.3 Tasks — to-do list

Build a proper task manager, not just a single checklist.

Required features:
- Create, edit, complete, reopen, delete, and archive tasks.
- Title, description, due date/time, priority, status, list/project, category, tags, and optional reminder.
- Views: Today, Upcoming, Overdue, All Tasks, Completed, and custom lists.
- Priorities: low, normal, high, urgent.
- Statuses: not started, in progress, waiting, done, archived.
- Subtasks/checklist items.
- Recurring tasks (daily, weekdays, weekly, monthly, custom weekdays, and end date where applicable).
- Sort, search, filter, and group by date, priority, or list.
- “Waiting on others” area inspired by image 1, with a person/company field and a follow-up date.
- Quick add and keyboard-friendly task creation.
- Task reminders should feed into the notifications system.
- Completing a task must update dashboard counts immediately and persist to Supabase.

### 5.4 Routines — daily habit and monthly tracking

This is a core feature. I want to mark every day whether I studied, went to the gym, walked, read, or completed any other routine.

Required features:
- Create any number of custom habits. Do not hardcode “study” or “gym”; allow users to rename, add, pause, and archive habits.
- Habit name, icon/emoji, colour, description, target frequency, target days, preferred time, and optional reminder.
- Daily one-tap completion / undo.
- Monthly tracker grid showing all dates and completion state for every habit.
- A clear month switcher and ability to view previous months.
- Streak count, completion percentage, weekly progress, monthly progress, and best streak.
- Optional quantity-based habits, such as “read 20 pages” or “drink 2 litres”.
- Notes on a habit log where useful.
- Allow backfilling a missed date and correcting a previous mark.
- Avoid counting future days as missed. Make streak rules explicit and consistent.
- Support habits that occur only on selected weekdays.
- Provide a compact daily checklist and a fuller calendar/heatmap view.

### 5.5 College — timetable, attendance, assignments, marks

Build a college tracker that I can configure after providing my timetable.

#### Setup and timetable
- Let the user create semesters/terms and subjects.
- Each subject should have a subject name, short code, optional faculty name, colour, credits (optional), and target attendance percentage.
- Let the user enter a weekly timetable: weekday, subject, start time, end time, room/location, and optional faculty.
- Support multiple timetable slots on one day and different schedules for different semesters/date ranges.
- Show today's classes and the weekly timetable.
- Let the user edit the timetable without losing already recorded attendance.

#### Daily attendance
- For each scheduled class/session, allow a fast daily status mark: Present, Absent, On Duty, or Cancelled.
- Allow attendance to be marked from the day timetable and from the subject detail page.
- Prevent duplicate attendance records for the same user, subject/session, and date.
- Show subject-wise attended classes, held classes, percentage, and trend.
- Show overall semester attendance and a clear warning when a subject is below its configured target.
- Default target may be 75%, but it must be user-editable and must not be hardcoded into all calculations.
- Cancelled classes should not count as classes held.
- Make the On Duty counting rule configurable (for example, count as attended or keep it separate).
- Do not count unmarked future sessions as absences. Clearly distinguish “not marked” from “absent”.
- Include a safe “what-if” calculator showing how many future classes would need to be attended to reach the target, with the calculation visible.

#### Assignments and marks
- Assignment title, subject, description, due date, status, priority, attachment/link, and optional reminder.
- Assignment statuses: not started, in progress, submitted, graded.
- Record test/exam marks with assessment name, subject, scored marks, maximum marks, date, and optional note.
- Show subject-wise and semester-wise marks summaries, percentages, and recent results.
- Keep marks editable and do not infer or fabricate marks.

### 5.6 Learning — books, podcasts, and notes

Create a personal learning log with separate filters for Books, Podcasts, Articles, Courses, and Other.

Each item should support:
- Title, creator/author/host, category/type, URL, cover image (optional), start date, completion date, status, rating, tags, and short review/notes.
- Statuses such as Want to Read/Listen, In Progress, Completed, Paused, and Dropped.
- Search, filters, and sorting.
- A dedicated Markdown notes area for takeaways, quotes, timestamps, and key learnings.
- Reading/listening history and monthly completed counts.
- Add an item quickly without filling every field.

### 5.7 Health — water, sleep, workouts, wellness

Follow image 4's card-based health dashboard.

Required features:
- Water tracker with a configurable daily goal, quick-add amounts, custom amount, daily total, and progress ring/bar.
- Water history by day and month.
- Sleep log with bedtime, wake time, and calculated duration. Allow manual correction.
- Workout log: workout type, date/time, duration, notes, and optional intensity.
- Workout types should be configurable (gym, walk, run, yoga, cycling, sports, etc.).
- Weekly and monthly summaries for water, sleep, and workouts.
- Optional steps field for manual entry. Do not claim automatic device step tracking unless a real integration is implemented.
- Quick actions directly from the dashboard and health page.
- Make targets user-configurable and avoid medical advice or diagnosis.

### 5.8 Finance — piggy bank and monthly expenses

Build a personal finance area that is clear and easy to update manually.

Required features:
- Currency preference, default to INR (₹), with user-configurable currency.
- Piggy bank / savings overview with total saved and progress toward a savings goal.
- Create multiple savings goals with target amount, target date, and notes.
- Add deposits/contributions to savings goals and show contribution history.
- Add income and expense transactions with amount, date, category, description, and optional note.
- Monthly total expenses, monthly income, net flow, and total savings contributions.
- Category breakdown for spending (food, travel, college, shopping, subscriptions, bills, etc.) and editable categories.
- Month selector and historical monthly summaries.
- Optional monthly budget and category budgets with progress / over-budget indicator.
- Optional recurring bill records and due-date reminders.
- Manual entry only for version one. Do not connect to bank accounts or scrape financial data.
- Clearly distinguish money saved from money spent; savings contributions must not accidentally inflate expense totals.
- Use accurate decimal/money handling (avoid floating-point rounding errors for currency calculations).

### 5.9 Memories — timeline, places, photos, vision boards

Create a private memories space inspired by image 2.

Required features:
- Upload multiple photos from desktop or mobile.
- Store image files in a **private Supabase Storage bucket**; do not make personal memories publicly accessible by default.
- Each memory should support capture date, title/caption, place/location text, people (optional free-text), tags, and notes.
- Timeline view grouped by day/month/year.
- Gallery view with responsive image cards.
- Filters by date, location, tag, and collection.
- Open a photo in a beautiful full-screen/lightbox view with metadata.
- Create collections/albums.
- Create one or more visual boards / scrapbook boards where the user can arrange and pin uploaded memories, add captions, and decorate with a small set of tasteful stickers.
- Upload progress, retry states, file validation, image preview, and deletion confirmation.
- Validate image type and size. Make limits configurable and document them.
- Use signed URLs or authenticated access to private files.
- Add a graceful empty state explaining how to add the first memory.

### 5.10 Journal — mood tracker and personal online diary

Create a private diary for writing about the day.

Required features:
- One journal entry per date by default, with the option to add multiple entries if desired.
- Mood selection using a small, tasteful set of moods (happy, calm, excited, okay, tired, stressed, sad, etc.). Allow a short mood note.
- Large comfortable writing editor that supports Markdown (headings, bold, lists, quotes, links, checklists).
- Autosave with a visible “Saving…” / “Saved” state and sensible debounce.
- Manual save as a fallback.
- Daily prompt ideas can be offered but should never be forced.
- Browse journal entries by calendar and timeline.
- Search entries by text and filter by mood/date.
- Journal data must be private and protected by RLS.
- Confirm before deleting an entry. Consider export of the user's own journal data.

### 5.11 My Dog — friendly pet-care tracker

Create a small friendly area for caring for my dog, inspired by the dog check-in card in image 1.

Required features:
- Set the dog's name, profile photo/avatar, birthday (optional), and notes.
- Daily quick actions: Feed, Water, Walk, Play, Pet/Cuddle, Grooming, and user-created care actions.
- Log date/time for each care action.
- Show the last time the dog was fed/watered/walked and the next scheduled action if a reminder is configured.
- Configure repeat schedules and reminders for care actions.
- A daily care checklist and care history.
- Use warm, gentle visuals. Keep this module useful, not overly gamified.

### 5.12 Settings and personalisation

Include:
- Profile name and avatar.
- Time zone (default `Asia/Kolkata`, editable).
- Currency (default INR, editable).
- Week-start preference (Monday or Sunday).
- Theme preference: warm light theme by default; calendar keeps its dark visual treatment. Optional system/dark mode can be added without breaking the visual reference.
- Notification preferences and quiet hours.
- Daily targets (water, attendance target, etc.).
- Data export (JSON and useful CSV exports where practical).
- Account sign out and account deletion flow with clear confirmation.

---

## 6. NOTIFICATIONS AND REMINDERS — IMPORTANT

Notifications must be configurable and tied to real user actions. Examples:
- A task is due soon or overdue.
- A calendar event is about to start.
- A college class is approaching.
- An assignment deadline is approaching.
- It is time to drink water according to the user's chosen interval/schedule.
- A habit/routine is scheduled for today.
- A dog-care action is due.
- A bill is approaching its due date.

### Required notification experience

- In-app notification centre with unread/read state, timestamp, linked item, and dismiss action.
- Per-reminder enable/disable, timing, and channel preference.
- Browser/PWA push notifications after explicit permission.
- Android-installed PWA/TWA should use supported web push notifications where available.
- Notification click should open the relevant task, event, assignment, or tracker screen.
- Respect user's time zone and quiet hours.
- Add snooze actions for suitable reminders.
- Avoid duplicate reminders using idempotent delivery records.
- Do not repeatedly notify after the user has completed the task or logged the habit.
- Ask for notification permission only after explaining the benefit or when the user enables notifications. Never trigger permission prompts on the first page load.
- If push notifications are unsupported or permission is denied, keep in-app reminders functional and explain the limitation.

### Technical implementation expectations

- Use a service worker and Web Push with VAPID keys for browser/PWA push.
- Store push subscriptions securely per authenticated user/device.
- Use a secure server-side scheduled job (Supabase scheduled Edge Function / `pg_cron`, or a Vercel Cron route if that fits the deployed setup) to find due reminders and send notifications. Verify the chosen scheduling mechanism is supported in the actual project environment and document its setup.
- Keep VAPID private keys and service-role credentials server-side only.
- Track notification delivery attempts and results. Make retries safe and idempotent.
- Provide a settings screen to test notifications and revoke/disable a device subscription.
- For Android APK packaging, prefer a Trusted Web Activity (TWA) using Bubblewrap for a hosted Vercel PWA if it provides the required experience. Configure Digital Asset Links (`/.well-known/assetlinks.json`) and document the signing-key fingerprint and domain verification steps. If the implementation requires native-only capabilities that TWA cannot provide, explain the trade-off and use Capacitor as an alternative without duplicating the UI.
- Do not claim reliable background notifications from browser timers alone. Scheduled reminders need a real server-side delivery mechanism for closed-app scenarios.

---

## 7. TECHNICAL ARCHITECTURE

Use a maintainable production-ready architecture. Preferred baseline:

### Frontend

- Next.js App Router.
- TypeScript with strict mode.
- React.
- Tailwind CSS with a carefully customised theme.
- Accessible UI primitives (Radix UI / shadcn components may be used as a base, but customise them to match the reference aesthetic).
- Lucide icons.
- Motion / Framer Motion for restrained interactions.
- React Hook Form + Zod for forms and validation where useful.
- A date library such as date-fns for date calculations, with explicit time-zone handling.
- Recharts or lightweight custom SVG charts for summaries where appropriate.
- Use a robust calendar implementation or custom calendar components that support the required design and interactions. Do not choose a library that prevents matching image 3.

### Backend and data

- Supabase Auth for authentication.
- Supabase Postgres for persistent data.
- Supabase Storage for private memory images and optional avatars.
- Supabase Row Level Security on every user-owned table.
- Supabase Edge Functions or secure server routes for privileged operations and notification sending.
- Vercel for hosting the Next.js application.
- Keep business logic in reusable services, not directly embedded in large UI components.

### PWA and Android

- Build the responsive web app as an installable PWA with manifest, icons, theme colours, and service worker.
- The PWA must work well on Android Chrome and desktop browsers.
- Package the hosted app as an Android TWA APK using Bubblewrap when feasible. Include the required files and setup documentation. Do not pretend an APK was signed or generated if the environment lacks Android SDK/signing credentials.
- Keep the web application as the single source of truth; do not build a separate Android-only frontend.

### Code quality

- TypeScript strict mode; avoid `any` unless justified and documented.
- Reusable components and clear feature folders.
- Centralised design tokens and app configuration.
- Server-side validation for sensitive writes.
- Loading, error, and empty states for every data-backed page.
- Optimistic updates only where rollback/error handling is correct.
- Pagination or lazy loading for growing memories, journal entries, and activity histories.
- Avoid unnecessary client-side fetching for static shell content.
- Use environment variables for all credentials and deployment-specific URLs.

---

## 8. SUPABASE DATABASE AND SECURITY DESIGN

Design a relational schema with migrations in source control. Include `created_at` and `updated_at` where applicable, indexes for common queries, foreign keys, sensible unique constraints, and a user ownership column for user data.

At minimum, design tables or equivalent well-structured entities for:

- `profiles` — user profile, display name, avatar, time zone, currency, preferences.
- `tasks`, `task_lists`, and optionally `task_tags` / `task_tag_links` — task manager, projects/lists, tags, subtasks, waiting-on details, recurrence metadata.
- `calendar_events` and `calendar_categories` — calendar event records and category colours.
- `habits` and `habit_logs` — configurable habits and per-date records.
- `college_terms`, `college_subjects`, `timetable_slots`, `class_sessions` or a reliable recurring timetable representation, `attendance_records`, `assignments`, and `assessment_marks`.
- `learning_items` and `learning_notes` — books, podcasts, articles, courses, and Markdown notes.
- `water_logs`, `sleep_logs`, and `workout_logs` — health tracking.
- `finance_categories`, `finance_transactions`, `savings_goals`, `savings_contributions`, and optionally `recurring_bills`.
- `memories`, `memory_collections`, and `memory_board_items` — metadata and visual board layout. Keep actual image bytes in Supabase Storage, not Postgres.
- `journal_entries` — mood and Markdown content.
- `pet_profiles`, `pet_care_actions`, and `pet_care_logs` — dog profile and care history.
- `reminders`, `push_subscriptions`, `notifications`, and `notification_deliveries` — reminder scheduling and delivery history.

You may adjust the exact schema if you can justify a simpler or more reliable design, but do not omit the required functionality.

### Security requirements

1. Enable RLS on every user-owned table.
2. Policies must restrict select/insert/update/delete to rows owned by `auth.uid()`.
3. Storage policies must ensure a user can access only their own private files and object paths.
4. Never trust a `user_id` sent by the browser. Derive ownership from the authenticated session in secure server-side code / RLS.
5. Validate all user input on the server or through database constraints in addition to client validation.
6. Use secure session handling appropriate for Next.js App Router and the installed Supabase SSR SDK.
7. Do not put service-role credentials in `NEXT_PUBLIC_*` variables.
8. Avoid logging journal content, health information, finance details, or private photo URLs.
9. Add indexes for `user_id`, date fields, due dates, and frequently queried relationships.
10. Provide SQL migrations and a documented way to apply them to a fresh Supabase project.

### Important calculation rules

- Attendance percentage: attended / counted classes held, with configurable On Duty treatment; cancelled and future/unmarked sessions must not be counted as absences.
- Habit progress: calculate from the habit's scheduled days, not every calendar day if the habit is not scheduled daily.
- Monthly finance totals: use the user's local calendar month and precise decimal/cents representation; do not mix savings deposits with expenses.
- Water progress: sum the user's water logs for the selected local date.
- Calendar recurrence: store enough rule data to consistently expand recurring events across views without creating uncontrolled duplicates.
- Reminder delivery: use a stable idempotency key so retries do not send duplicate notifications.
- Use the profile's time zone for local date boundaries and reminder scheduling. Default to `Asia/Kolkata` until the user changes it.

---

## 9. ONBOARDING AND FIRST-RUN EXPERIENCE

Create a short, skippable onboarding flow that helps the user set up the planner without requiring every module to be filled in immediately.

Suggested steps:
1. Sign up / sign in.
2. Set display name, avatar (optional), time zone, currency, and week-start preference.
3. Choose which dashboard widgets to show.
4. Optionally add initial habits (examples can be suggested, but must be editable and must not be saved without the user's choice).
5. Optionally set water goal and notification preferences.
6. Optionally create a college term, subjects, and weekly timetable. Allow this to be skipped and completed later.
7. Optionally add dog profile details.

After onboarding, show a polished first-day dashboard with helpful empty states and clear quick-add actions. Do not fill a new user's account with fabricated tasks, attendance, transactions, journal entries, or memories.

---

## 10. RESPONSIVE BEHAVIOUR

Treat mobile as a first-class experience, not a compressed desktop layout.

### Mobile requirements

- No horizontal page overflow.
- Compact top navigation and bottom navigation / drawer with accessible labels.
- Full-width cards and forms with touch-friendly controls.
- Use bottom sheets or full-screen dialogs for create/edit flows where appropriate.
- Calendar month view must remain legible. Week/day can scroll horizontally with a clear current-day focus.
- Habit month tracking must support a usable mobile layout (for example, a horizontally scrollable grid with a sticky habit label or a compact date strip).
- Memory upload must work with Android mobile file picker and camera selection where supported.
- Journal editor must have comfortable typing space and must not lose text when navigating accidentally.
- Do not rely on hover-only interactions.

### Tablet and desktop requirements

- Use the desktop sidebar and richer multi-column layouts when enough width is available.
- Keep content widths readable; do not stretch text fields or journal content across the entire screen unnecessarily.
- Calendar columns, dashboard panels, and data tables should reflow appropriately.

---

## 11. PWA, OFFLINE, AND DATA PORTABILITY

- Add a valid web app manifest with app name, short name, icons, display mode, theme colour, and start URL.
- Add service worker support for app shell caching and Web Push notifications.
- Do not cache private API responses or sensitive personal data in a shared/public cache.
- If adding offline capture, queue only safe user actions locally and sync with conflict handling. At minimum, preserve an unsaved journal draft locally until successfully saved, and show the sync state clearly.
- Add export options for personal data (JSON backup and practical CSV exports for tasks, attendance, learning, and finance). Do not expose another user's data in an export.
- Document that cloud sync requires an internet connection; make offline limitations explicit.

---

## 12. PERFORMANCE, ACCESSIBILITY, AND RELIABILITY

- Optimise image uploads and image display (appropriate resizing/thumbnail strategy, lazy loading, and compression where safe).
- Use pagination / infinite loading for large galleries and histories.
- Avoid unnecessary re-renders in calendar grids and habit matrices.
- Keep initial dashboard loading fast; load secondary data progressively.
- Use responsive image sizing and avoid layout shifts.
- Provide error boundaries and a friendly recoverable error state.
- Add empty, loading, success, and failure states for asynchronous actions.
- Confirm destructive actions and support undo for low-risk actions such as task completion where practical.
- Make keyboard focus visible and ensure the main flows are usable without a mouse.
- Respect reduced-motion settings.
- Use semantic labels for controls and accessible chart descriptions / summaries.

---

## 13. TESTING AND ACCEPTANCE CRITERIA

Write real tests for core calculations and user flows. At minimum:

### Unit / logic tests
- Attendance percentage, including absent, present, on-duty configuration, cancelled sessions, and unmarked future classes.
- Attendance “classes needed” what-if calculation.
- Habit completion percentage and streaks for daily and selected-weekday habits.
- Finance monthly totals and savings-vs-expense separation.
- Water daily total and target progress.
- Time-zone-aware date boundaries for the configured user time zone.
- Recurring event expansion and reminder deduplication.

### Integration / end-to-end flows
- Sign up / sign in and protected routes.
- Create, edit, and complete a task; confirm the dashboard count updates.
- Create a habit and mark it complete on a date; verify month grid and streak.
- Add a timetable subject and slot; mark attendance; verify subject percentage.
- Add an assignment and mark; verify they appear on the college page / dashboard where relevant.
- Add a water log and workout; verify health summaries.
- Add income, expense, and savings contribution; verify monthly totals.
- Upload a memory; verify only the signed-in user can access it.
- Create a journal entry, change mood, navigate away, and verify autosave.
- Log a dog-care action and verify history / next reminder.
- Create a reminder and verify it appears in the in-app notification centre. Test web push when VAPID / push setup is available.

### Visual / responsive QA

- Compare the dashboard to image 1 and image 5.
- Compare the calendar to image 3, especially the dark sidebar, lime selected-date treatment, mini month, and Month/Week/Day switcher.
- Compare the health page to image 4.
- Compare memories/vision board to image 2.
- Verify at 375px, 768px, 1024px, and 1440px widths.
- Check keyboard focus, reduced motion, readable contrast, and touch targets.

### Definition of done

The project is not complete until:
- All primary navigation routes render real, coherent pages.
- Core create/read/update/delete flows work and persist to Supabase.
- RLS and private storage policies are implemented and documented.
- All key calculations have tests.
- Notification preferences and in-app reminders work; web push is implemented to the extent supported by configured credentials.
- The app is responsive and installable as a PWA.
- Android TWA/APK configuration and exact build instructions are included.
- `.env.example`, Supabase migrations, README, and deployment instructions are present.
- No major page consists only of placeholder UI.
- `lint`, `typecheck`, tests, and production build pass, or any remaining blocker is explicitly documented.

---

## 14. SUGGESTED PROJECT STRUCTURE

Adapt to the existing repository if needed, but keep feature boundaries clear. One possible structure:

```text
src/
  app/
    (auth)/
      sign-in/
      sign-up/
    (app)/
      today/
      calendar/
      tasks/
      routines/
      college/
      learning/
      health/
      finance/
      memories/
      journal/
      dog/
      settings/
    api/                 # secure route handlers only when needed
  components/
    shell/
    navigation/
    dashboard/
    calendar/
    tasks/
    routines/
    college/
    learning/
    health/
    finance/
    memories/
    journal/
    dog/
    notifications/
    ui/
  config/
    branding.ts
    navigation.ts
  lib/
    supabase/
    auth/
    dates/
    notifications/
    validation/
    calculations/
    storage/
  hooks/
  types/
  styles/
    tokens.css
supabase/
  migrations/
  functions/
public/
  icons/
  manifest.webmanifest
  service-worker.js
android/                  # only if TWA / Android packaging is created in repo
```

Keep domain calculations in pure functions so they can be tested independently of React components.

---

## 15. IMPLEMENTATION ORDER — BUILD IT IN THIS SEQUENCE

Do not try to build every feature as one unstructured code dump. Deliver complete layers in a deliberate sequence, and keep the app runnable throughout.

### Phase 1 — foundation and design system
- Inspect repository and reference images.
- Create plan/status files.
- Set up Next.js / TypeScript / Tailwind if needed.
- Define colour tokens, typography, spacing, radii, buttons, cards, sidebars, dialogs, toasts, and responsive app shell.
- Build the main navigation and authentication shell.
- Set up Supabase SSR client, environment validation, profile bootstrap, and protected routes.
- Add the first migration and RLS pattern.

### Phase 2 — dashboard, tasks, calendar
- Build Today dashboard with live Supabase queries.
- Implement Tasks end-to-end.
- Implement Year / Month / Week / Day calendar views and event CRUD.
- Connect tasks/events/reminders and dashboard summary cards.
- Match the visual references before moving on.

### Phase 3 — routines and college
- Build configurable habits with monthly tracker, completion logs, and streak calculations.
- Build college subjects, timetable, daily attendance, assignments, and marks.
- Add tests for attendance and habit logic.

### Phase 4 — health, learning, finance
- Build water, sleep, workout tracking.
- Build books/podcasts/articles tracker and Markdown learning notes.
- Build income/expense tracking, monthly summaries, and piggy bank savings goals.
- Add calculation tests.

### Phase 5 — memories, journal, dog
- Build private image uploads, timeline/gallery, collections, and vision boards.
- Build mood diary with reliable autosave and search.
- Build dog profile, care logs, and reminders.

### Phase 6 — notifications, PWA, Android
- Build in-app notification centre and reminder preferences.
- Implement Web Push, server-side scheduled delivery, deduplication, and testing when credentials are configured.
- Add PWA manifest/service worker/icons and install flow.
- Add TWA / Bubblewrap configuration and Digital Asset Links documentation for Android APK generation.

### Phase 7 — polish, QA, deployment
- Complete responsive pass and reference-image comparison.
- Add tests and run lint/typecheck/build.
- Fix accessibility, loading, error, empty, and offline-draft states.
- Complete README, `.env.example`, Supabase migrations/setup, Vercel deployment, push setup, and Android APK instructions.
- Update `IMPLEMENTATION_STATUS.md` with what is complete and any external setup still required.

---

## 16. REQUIRED ENVIRONMENT AND SETUP DOCUMENTATION

Create `.env.example` containing only variable names and safe placeholder values. Likely variables include (adjust to the exact SDK / implementation):

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@example.com
```

If the final implementation uses additional variables, document them. Do not expose privileged keys via `NEXT_PUBLIC_` variables.

Create a detailed `README.md` that explains:
- Local prerequisites and installation.
- How to run the application.
- How to create/configure a Supabase project.
- How to apply database migrations.
- How to create the private Storage bucket and apply Storage policies.
- How to configure Auth redirect URLs.
- How to set notification / VAPID secrets and scheduled delivery.
- How to deploy to Vercel and configure the production domain.
- How to install the PWA on Android.
- How to generate a signed Android TWA APK with Bubblewrap, including Digital Asset Links and signing fingerprint steps.
- Which features need external setup and what happens before setup is complete.

---

## 17. FINAL INSTRUCTION — START BUILDING NOW

First inspect the five reference files in `images/` and the current repository. Then create `BUILD_PLAN.md` and `IMPLEMENTATION_STATUS.md` and begin Phase 1 immediately.

**Do not return only a plan, a design description, or static mockups. Build the working application.** Implement real Supabase-backed data flows, secure authentication, the complete page structure, the calendar's four views, and the responsive visual system. Continue through the phases in order, testing as you go.

Make product decisions with care, preserve the visual identity described above, and keep the implementation maintainable. At the end, report what is genuinely complete and what requires my own credentials, domain, Android SDK, signing key, or deployment action.
