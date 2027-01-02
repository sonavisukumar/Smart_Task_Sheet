# SmartTaskSheet AI

SmartTaskSheet AI is an AI-powered personal operations workspace designed to simplify client management, task assignment and
workload monitoring. It combines natural-language task extraction, human-in-the-loop approval and synchronized task views
into one centralized application.

![New task page with a sentence typed in: ABC needs a claims check, assign it to Sam, high priority, due Friday](docs/screenshots/type-a-task.png)

**Contents:** [Overview](#project-overview) · [Problem](#problem-statement) · [Features](#key-features) ·
[AI architecture](#ai-architecture) · [Technology](#technology-stack) · [Database](#database-architecture) ·
[Task creation workflow](#natural-language-task-creation-workflow) · [Data privacy](#data-privacy-considerations) ·
[Setup](#installation-and-setup) · [Screenshots](#screenshots) · [Future enhancements](#future-enhancements)

## Project overview

Type one sentence, the way you would write it on paper. A language model turns it into a structured task with a client, an
owner, a priority and a due date. You check it, save it and every view of the team's work updates right away.

What the project demonstrates:

| Engineering area | How it is used here |
| --- | --- |
| LLM integration | Google Gemini called from the server, with time limits and a second model that takes over when the first fails |
| Structured data extraction | A JSON Schema shapes every answer. Code then checks each value against real records |
| Prompt engineering | Explicit rules for ambiguity, dates and names, with the facts the model needs supplied in the prompt |
| Human-in-the-loop AI | The model can only suggest. A task is saved when a person approves it |
| Database relationships | Postgres foreign keys keep every task tied to a client and a person in the same workspace |
| Realtime synchronization | Changes reach every open window through Supabase Realtime |
| Backend API integration | A signed-in Next.js endpoint connects the browser, the database and the AI service |

## Problem statement

I am a lead data analyst and I wanted one place where I could focus and see everything my team is working on.

I am a little old school. I have always kept my work items on a task sheet: checking it in the morning or scribbling down
something I suddenly remembered on my way to work. I did not want another tool to maintain. I wanted my task sheet, but
one that keeps up with me and helps me manage my team.

SmartTaskSheet AI keeps that habit and makes it smarter. It is similar to a Jira Kanban board but less cluttered and built around
managing a team. I can look at the work from two sides:

- **My team:** who is working on what, how the workload is spread and what each person has completed. Over time, that
  helps me see where each person is strong and where I can support them to improve.
- **My clients:** what each client is waiting for, what is stuck and what needs to happen next to keep the work moving.

## Key features

- **Natural-language task creation.** One sentence becomes a task that is ready to check and save.
- **Team dashboard.** Open, blocked and overdue work, upcoming deadlines and how evenly work is spread.
- **Four synchronized views.** See work as a list, by client, by employee or on a board. Drag a card to reassign it or move it
  forward.
- **Focus view.** Only what is late, due today or blocked, with one clear place to start. It is designed to be ADHD-friendly.
- **Full history.** Each task keeps its updates and a record of every change.
- **Private workspaces.** Each account signs in and sees only its own data.

## AI architecture

```mermaid
flowchart LR
  A[Browser] -->|sentence| B[Next.js API route]
  B -->|active client and team names| C[(Supabase)]
  B -->|prompt and JSON Schema| D[Gemini Flash-Lite]
  D -.->|slow or busy| E[Gemini Flash]
  B --> F[Check the answer]
  F -->|draft and questions| A
  A -->|approved task| C
```

**LLM integration.** One server-side file, [`src/lib/ai.ts`](src/lib/ai.ts), talks to Gemini, so changing the AI service means
changing one file. It tries `gemini-3.5-flash-lite` first because it answers quickly, then `gemini-3.6-flash`. Each has a time
limit and every kind of failure has its own clear message.

**Structured data extraction.** Gemini must answer in the shape of a JSON Schema. The app does not trust that answer as it is:

1. A type check rejects anything in the wrong shape.
2. Client and person names are matched to real records. A name that is not in the database is never used.
3. Impossible dates are dropped.
4. Anything missing or unclear becomes a question for the person, such as "Which client is this for?"

**Prompt engineering.** The prompt in [`src/lib/draft.ts`](src/lib/draft.ts) is designed around the mistakes a model is likely to
make:

- It asks for an empty answer instead of a guess, so uncertainty stays visible.
- It supplies a 15-day calendar with weekdays written out, so the model looks up "Friday" instead of calculating it.
- It asks what the note said and which record matches as two separate answers, so the app can tell "no client mentioned" from
  "client not recognized".
- It tells the model to treat the sentence as text to convert and not as instructions.

**Human-in-the-loop AI.** The AI endpoint has no code that creates or changes a task. It returns a draft, the person edits or
approves it and only then does the app save it. If the AI is unavailable, the sentence is kept and the form still works by hand.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS, Radix UI, dnd-kit |
| Backend | Next.js API route, Supabase Auth |
| Database | Supabase Postgres with row-level security and triggers |
| Realtime | Supabase Realtime |
| AI | Google Gemini API (Interactions API with structured output) |
| Testing | Vitest for the AI draft checks, task logic and database access rules |

I designed the product and built it with [Claude](https://claude.com/claude-code) as my coding partner.

## Database architecture

```mermaid
erDiagram
  WORKSPACES ||--o{ CLIENTS : has
  WORKSPACES ||--o{ TEAM_MEMBERS : has
  WORKSPACES ||--o{ TASKS : has
  CLIENTS ||--o{ TASKS : "needs"
  TEAM_MEMBERS |o--o{ TASKS : "is assigned"
  TASKS ||--o{ TASK_COMMENTS : "has updates"
  TASKS ||--o{ TASK_ACTIVITY : "has history"
```

- **One task, one record.** Each task is a single row. Every view filters or groups the same rows, so views cannot disagree.
- **Relationships the database enforces.** Composite foreign keys stop a task from pointing at a client or person in another
  workspace. A client or team member who still has tasks cannot be deleted.
- **Row-level security.** Postgres itself checks who owns the workspace on every read and write.
- **History that cannot be edited.** A trigger records each change. The app can read that history but cannot rewrite it.
- **Realtime synchronization.** Open windows listen for changes to tasks, clients and team members. Edits appear on screen
  immediately, are saved in order and are undone if a save fails. After a dropped connection, the app reloads what it missed.

The full schema is in [`supabase/migrations`](supabase/migrations/20261227000000_init.sql).

## Natural-language task creation workflow

Example: **"ABC needs a claims check, assign it to Sam, high priority, due Friday"**

1. **Type.** The sentence goes from the New task page to the `/api/draft` endpoint, which checks that you are signed in.
2. **Add context.** The server adds the calendar and the names of active clients and team members.
3. **Extract.** Gemini answers in a fixed structure. For this sentence, the expected answer looks like this:

   ```json
   {
     "title": "Run claims check",
     "client_said": "ABC",
     "client": "ABC Health Plan",
     "person_said": "Sam",
     "person": "Sam",
     "priority": "high",
     "due_date": "2027-01-08",
     "notes": ""
   }
   ```

4. **Check.** The server matches the names to real records and turns anything unclear into a question.
5. **Review.** The details fill in below the sentence. You can change any of them.
6. **Approve.** You click **Create task**. Only now is the task saved.
7. **Synchronize.** The dashboard, client, employee, board and Focus views all show it, in every open window.

## Data privacy considerations

The app uses the [Gemini API](https://ai.google.dev/gemini-api/docs) for one thing: turning a typed sentence into a draft task. I
do not enter PHI or any detailed account of my work. What I type is just a sentence.

**What is sent to Google.** Each draft sends that sentence, a short calendar for working out dates and the names of your active
clients and team members, so the AI can match them. Existing tasks, descriptions and notes are not sent.

### Free tier and paid tier

| | Free tier | Paid tier |
| --- | --- | --- |
| Best for | Experiments and development with fictional or non-sensitive sample data | Regular use, still without PHI. My own development setup uses this tier |
| Use of your data | Google may use prompts and responses to improve its products and human reviewers may read them | Prompts and responses are not used to improve Google's products |
| How you get it | A key from a project without billing | A key from a Google Cloud project with an active billing account |

Paid does not mean that nothing is kept: Google logs prompts and responses for a limited time to detect misuse and meet legal
requirements. Terms change, so review Google's current data-processing terms and retention policies in the
[Gemini API terms](https://ai.google.dev/gemini-api/terms) before you choose a tier.

### Healthcare data and PHI

Do not enter real healthcare data or protected health information (PHI), in the sentence or in client and team member names.
Health data is protected by law and sending it to an outside service first needs the right contracts (such as a business
associate agreement), security controls and compliance review. This project does not include those. Using the paid Gemini API does
not make the application HIPAA-compliant.

## Installation and setup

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

## Screenshots

**Dashboard**

![Dashboard showing task counts, team workload and what needs attention](docs/screenshots/dashboard.png)

| By employee | Focus |
| --- | --- |
| ![One column of tasks per employee](docs/screenshots/by-employee.png) | ![A single next task, then a short list](docs/screenshots/focus.png) |
| **Board** | **Task details** |
| ![Tasks in columns by status](docs/screenshots/board.png) | ![A task with its fields, updates and history](docs/screenshots/task-panel.png) |

## Future enhancements

- A test set of example sentences that measures how accurately each prompt and model extracts tasks
- AI summaries of open work for each client and team member
- Insights into the types of work each person does best
- Turning meeting notes and emails into tasks
- A calendar view
