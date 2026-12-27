# Smart Task Sheet

A task app for a team lead who juggles many clients. Work comes in from every direction, gets assigned to a small team,
and has to be tracked from both sides: what does each client need, and what is each person working on?

You enter a task once, by form or by typing a sentence that AI turns into a draft. It then shows up in every view.

![Dashboard with task counts, team workload and what needs attention](docs/screenshots/dashboard.png)

All names and tasks in this repository are made up.

## Why I built this

I'm a lead data analyst, and I wanted one place where I could focus and see everything my team is working on.

I'm a little old school. I've always kept my work items on a task sheet: checking it in the morning, or scribbling down
something I suddenly remembered on my way to work. I didn't want another tool to maintain. I wanted my task sheet, but
one that keeps up with me and helps me manage my team.

This app keeps that habit and makes it smarter. I type the same kind of sentence I would have written on paper, and AI
turns it into a task for me to check and save.

It's similar to a Jira Kanban board, but less cluttered and built around managing a team. I can look at the work from two
sides:

- **My team:** who is working on what, how the workload is spread, and what each person has completed. Over time, that
  helps me see where each person is strong and where I can support them to improve.
- **My clients:** what each client is waiting for, what is stuck, and what needs to happen next to keep the work moving.

## What it does

- **One task, many views.** All tasks, by client, by employee and a drag-and-drop board all read the same record, so a
  change in one shows in the others right away.
- **AI drafting.** Type "ABC needs a claims check, assign it to Sam, high priority, due Friday" and the form fills itself in.
- **Dashboard.** Open, blocked and overdue work, upcoming deadlines, and how evenly work is spread across the team.
- **Focus view.** Only what is late, due today or blocked, with one clear place to start. Designed to be ADHD-friendly.
- **History and comments.** Every change to a task is recorded.

| By employee | Focus |
| --- | --- |
| ![One column of tasks per employee](docs/screenshots/by-employee.png) | ![A single next task, then a short list](docs/screenshots/focus.png) |
| **Board** | **Task details** |
| ![Tasks in columns by status](docs/screenshots/board.png) | ![A task with its fields, comments and history](docs/screenshots/task-panel.png) |

## How the AI part works

1. The server sends Google Gemini the sentence, a short calendar, and the names of active clients and team members.
2. Gemini must answer in a fixed format: title, client, person, priority, due date and notes.
3. The app checks that answer against the real lists. If it can't match a client or person, it asks instead of guessing.
4. The form opens filled in. **Nothing is saved until you choose Create task.**

If the first model is slow or busy, the app tries a second one. If both fail, your sentence is kept and you can fill in
the form yourself. The AI key stays on the server and never reaches the browser.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Radix UI, Supabase (Postgres, Auth, Realtime) and Google Gemini.

I designed this app and built it with [Claude](https://claude.com/claude-code).

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer and a free [Supabase](https://supabase.com) account.

1. Create a Supabase project. In its SQL Editor, run `supabase/migrations/20261227000000_init.sql` once.
2. In Supabase under Authentication > URL Configuration, set **Site URL** to `http://localhost:3000` and add
   `http://localhost:3000/**` to the redirect URLs.
3. Copy `.env.example` to `.env.local` and fill in the project's URL and *publishable* key. Never use the *secret* key.
4. In a terminal, in this folder:

   ```
   npm install
   npm run dev
   ```

5. Open http://localhost:3000 and choose **Create an account**. Use the email address of your Supabase account, because
   Supabase's built-in email only delivers to members of your organization. Open the confirmation email in the same browser.
6. Choose **Load sample data** to look around. "Remove sample data" in the sidebar clears it later.
7. In Supabase under Authentication, turn off new sign-ups, so nobody else can create an account.

**AI drafting is optional.** Get a free key from [Google AI Studio](https://aistudio.google.com/api-keys) and add it to
`.env.local` as `GEMINI_API_KEY=your-key`. Git ignores that file.

## Privacy and access

- Only the signed-in owner can read or change a workspace. The database enforces this (row-level security), not just the
  app. Team members don't sign in yet.
- Change history is written by the database and can't be edited, though deleting a task removes its history too.
- **Use sample data with AI drafting.** On Gemini's free tier, Google can use what you send to improve its products.
- This is not set up for patient information (PHI). Supabase's Free plan also pauses after a week of low activity and has
  no automatic backups.

## For developers

| Command | What it does |
| --- | --- |
| `npm run dev` | Run locally |
| `npm run build` | Production build |
| `npm run lint`, `npm run typecheck` | Checks |
| `npm test` | Unit tests, plus database tests when `.env.local` points at a local Supabase (`npx supabase start`, needs Docker) |

- `supabase/migrations/`: tables, access rules, history triggers, sample data
- `src/lib/store.tsx`: the one task list every view shares, saving, and live updates
- `src/lib/tasks.ts`: filtering, sorting, grouping, overdue rules
- `src/lib/draft.ts`, `src/app/api/draft/`: turning a sentence into a draft task; `src/lib/ai.ts`: the AI service
- `src/components/`: screens' building blocks; `src/app/`: pages
