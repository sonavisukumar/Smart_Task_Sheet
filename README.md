# Smart Task Sheet

**Jot down work the way you'd write it on paper.** Type one sentence, and AI turns it into a task with a client, an owner, a
priority and a due date.

![New task page that looks like a ruled sheet, with a sentence typed in: ABC needs a claims check, assign it to Sam, high priority, due Friday](docs/screenshots/type-a-task.png)

Every view of your team's work then updates right away.

![Dashboard showing task counts, team workload and what needs attention](docs/screenshots/dashboard.png)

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

- **Turns a sentence into a task.** Type "ABC needs a claims check, assign it to Sam, high priority, due Friday". The details
  fill themselves in, and you approve them with one click. Then the sheet is blank again, ready for the next one.
- **Shows the whole team at a glance.** The dashboard covers open, blocked and overdue work, upcoming deadlines, and how
  evenly work is spread.
- **Gives every task four views.** See work as a list, by client, by employee or on a board. Drag a card to reassign it or
  move it forward.
- **Cuts the noise.** The Focus view shows only what is late, due today or blocked, with one clear place to start. It is
  designed to be ADHD-friendly.
- **Remembers what happened.** Each task keeps its updates and a full history of changes.

| By employee | Focus |
| --- | --- |
| ![One column of tasks per employee](docs/screenshots/by-employee.png) | ![A single next task, then a short list](docs/screenshots/focus.png) |
| **Board** | **Task details** |
| ![Tasks in columns by status](docs/screenshots/board.png) | ![A task with its fields, updates and history](docs/screenshots/task-panel.png) |

## How it works

```mermaid
flowchart LR
  A[Your sentence] --> B[AI drafts the task]
  B --> C[App matches the client and person]
  C --> D[You review and save]
  D --> E[(One task record)]
  E --> F[Dashboard]
  E --> G[By client]
  E --> H[By employee]
  E --> I[Board and Focus]
```

The choices behind it:

- **AI suggests, people decide.** A draft is only saved when you approve it. If the AI isn't sure which client or person you
  mean, the app asks instead of guessing.
- **One task, one record.** Views never keep their own copies, so they can't disagree. A change in one window shows up live
  in the others.
- **AI is a shortcut, not a dependency.** If the first model is slow or busy, a second one takes over. If both are, your
  sentence is kept and the form still works by hand.
- **Privacy is enforced in the database.** Row-level security keeps each account's workspace separate, and the AI key never
  reaches the browser.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Radix UI, Supabase (Postgres, Auth, Realtime) and Google Gemini.

I designed the product and built it with [Claude](https://claude.com/claude-code) as my coding partner.

## What's next

- A calendar view
- AI summaries of open work for each client and team member
- Insights into the types of work each person does best
- Turning meeting notes and emails into tasks

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer, a free [Supabase](https://supabase.com) project and, for AI drafting, a
free [Gemini API key](https://aistudio.google.com/api-keys).

1. In Supabase, open the SQL Editor and run `supabase/migrations/20261227000000_init.sql`.
2. Under Authentication > URL Configuration, set the **Site URL** to `http://localhost:3000` and add
   `http://localhost:3000/**` to the redirect URLs.
3. Copy `.env.example` to `.env.local` and fill in your project's URL, its publishable key and your Gemini key.
4. Start the app:

   ```
   npm install
   npm run dev
   ```

5. Open http://localhost:3000, create an account with the email you use for Supabase, and confirm it from your inbox. Choose
   **Load sample data** to explore a ready-made team.

<details>
<summary>Good to know</summary>

- Supabase's built-in email only reaches members of your Supabase organization. Connect your own email service to invite
  others, or turn off new sign-ups to keep the app to yourself.
- AI drafting sends Google your sentence and the names of your active clients and team members. On Gemini's free tier, Google
  can use that to improve its products; the paid tier has different terms.
- The app is made for managing work, not for storing patient records.

</details>

<details>
<summary>For developers</summary>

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

</details>
