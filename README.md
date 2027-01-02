# Smart Task Sheet

An AI-powered team operations platform for managing client assignments, team workloads and task progress through natural
language and synchronised task views.

**Jot down work the way you would write it on paper.** Type one sentence and AI turns it into a task with a client, an
owner, a priority and a due date.

![New task page with a sentence typed in: ABC needs a claims check, assign it to Sam, high priority, due Friday](docs/screenshots/type-a-task.png)

Every view of your team's work then updates right away.

![Dashboard showing task counts, team workload and what needs attention](docs/screenshots/dashboard.png)

## Why I built this

I am a lead data analyst and I wanted one place where I could focus and see everything my team is working on.

I am a little old school. I have always kept my work items on a task sheet: checking it in the morning or scribbling down
something I suddenly remembered on my way to work. I did not want another tool to maintain. I wanted my task sheet, but
one that keeps up with me and helps me manage my team.

This app keeps that habit and makes it smarter. I type the same kind of sentence I would have written on paper and AI
turns it into a task for me to check and save.

It is similar to a Jira Kanban board but less cluttered and built around managing a team. I can look at the work from two
sides:

- **My team:** who is working on what, how the workload is spread and what each person has completed. Over time, that
  helps me see where each person is strong and where I can support them to improve.
- **My clients:** what each client is waiting for, what is stuck and what needs to happen next to keep the work moving.

## What it does

- **Turns a sentence into a task.** Type "ABC needs a claims check, assign it to Sam, high priority, due Friday". The details
  fill themselves in and you approve them with one click. Then the sheet is blank again, ready for the next one.
- **Shows the whole team at a glance.** The dashboard covers open, blocked and overdue work, upcoming deadlines and how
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

- **AI suggests, people decide.** A draft is only saved when you approve it. If the AI is not sure which client or person you
  mean, the app asks instead of guessing.
- **One task, one record.** Views never keep their own copies, so they cannot disagree. A change in one window shows up live
  in the others.
- **AI is a shortcut, not a dependency.** If the first model is slow or busy, a second one takes over. If both are, your
  sentence is kept and the form still works by hand.
- **Privacy is enforced in the database.** Row-level security keeps each account's workspace separate and the AI key never
  reaches the browser.

## Built with

Next.js, React, TypeScript, Tailwind CSS, Radix UI, Supabase (Postgres, Auth, Realtime) and Google Gemini.

I designed the product and built it with [Claude](https://claude.com/claude-code) as my coding partner.

## What is next

- A calendar view
- AI summaries of open work for each client and team member
- Insights into the types of work each person does best
- Turning meeting notes and emails into tasks

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer, a free [Supabase](https://supabase.com) project and a
[Gemini API key](#configure-the-gemini-api) for AI drafting.

1. In Supabase, open the SQL Editor and run `supabase/migrations/20261227000000_init.sql`.
2. Under Authentication > URL Configuration, set the **Site URL** to `http://localhost:3000` and add
   `http://localhost:3000/**` to the redirect URLs.
3. Copy `.env.example` to `.env.local` and fill in your project's URL, its publishable key and your Gemini key.
4. Start the app:

   ```
   npm install
   npm run dev
   ```

5. Open http://localhost:3000, create an account with the email you use for Supabase and confirm it from your inbox. Choose
   **Load sample data** to explore a ready-made team.

## Gemini API and data privacy

Smart Task Sheet uses the [Gemini API](https://ai.google.dev/gemini-api/docs) for one thing: turning a typed sentence into a
draft task. I do not enter PHI or any detailed account of my work. What I type is just a sentence.

**What is sent to Google.** Each draft sends that sentence, a short calendar for working out dates and the names of your active
clients and team members, so the AI can match them. Existing tasks, descriptions and notes are not sent.

### Free tier and paid tier

| | Free tier | Paid tier |
| --- | --- | --- |
| Best for | Experiments and development with fictional or non-sensitive sample data | Regular use, still without PHI. My own development setup uses this tier |
| Use of your data | Google may use prompts and responses to improve its products and human reviewers may read them | Prompts and responses are not used to improve Google's products |
| How you get it | A key from a project without billing | A key from a Google Cloud project with an active billing account |

Paid does not mean that nothing is kept: Google logs prompts and responses for a limited time to detect misuse and meet legal requirements.
Terms change, so
review Google's current data-processing terms and retention policies in the
[Gemini API terms](https://ai.google.dev/gemini-api/terms) before you choose a tier.

### Configure the Gemini API

1. Create a key in [Google AI Studio](https://aistudio.google.com/api-keys). For the paid tier,
   [turn on billing](https://ai.google.dev/gemini-api/docs/billing) for the project that holds the key.
2. Copy `.env.example` to `.env.local` and add the key:

   ```
   GEMINI_API_KEY=your-key-here
   ```

3. Restart the app. Without a key, everything except AI drafting still works.

### Keep the key secret

- **Where it lives:** in `.env.local` on your computer or in your host's secret environment variables. Only the server reads it,
  so never add `NEXT_PUBLIC_` to its name. That prefix would send it to every browser.
- **Why it must never be committed to GitHub:** anyone who finds the key can use it and you pay the bill. Deleting it later is
  not enough because it stays in the Git history. This repository ignores `.env.local` for that reason.
- **If it ever leaks:** delete the key in Google AI Studio and create a new one.

### Healthcare data and PHI

Do not enter real healthcare data or protected health information (PHI), in the sentence or in client and team member names.
Health data is protected by law and sending it to an outside service first needs the right contracts (such as a business
associate agreement), security controls and compliance review. This project does not include those. Using the paid Gemini API does
not make the application HIPAA-compliant.

<details>
<summary>Good to know</summary>

- Supabase's built-in email only reaches members of your Supabase organization. Connect your own email service to invite
  others or turn off new sign-ups to keep the app to yourself.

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
- `src/lib/store.tsx`: the one task list every view shares, saving and live updates
- `src/lib/tasks.ts`: filtering, sorting, grouping, overdue rules
- `src/lib/draft.ts`, `src/app/api/draft/`: turning a sentence into a draft task; `src/lib/ai.ts`: the AI service
- `src/components/`: screens' building blocks; `src/app/`: pages

</details>
