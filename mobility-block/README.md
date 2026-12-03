# Mobility Block

A simple workout-plan writer for coaches. Write a week of training for a client (movements, sets like `2x12`, a cue for each one) and send them a single link. The client opens a clean, phone-friendly page with a video button for every exercise and a box to tick as they go. The coach sees how much they've finished.

## Screens

- **`/`**: landing page plus the coach's list of plans, with client progress, copy-link, duplicate, and delete.
- **`/plan/:id`**: the editor (autosaves).
- **`/p/:id`**: the client page. Read-only plan, tick-off checkboxes (saved), "Clear this week", and a print layout.

## Tech

- **Frontend:** Vite + React 19 + TypeScript, plain CSS, tiny built-in router.
- **API:** a Cloudflare Worker (Hono) in `worker/index.ts`, serving `/api/*`. Static files are served by Workers Assets.
- **Data:** Cloudflare D1 (SQLite). Migrations are in `migrations/`.

## Run locally

```bash
npm install
npm run db:local   # create the local database
npm run dev        # builds the frontend and runs the Worker at http://localhost:8787
```

## Deploy (free Cloudflare account)

```bash
npx wrangler login
npx wrangler d1 create mobility-block      # copy the printed database_id into wrangler.jsonc
npm run db:remote                          # apply migrations to the real database
npm run deploy                             # build + publish; prints your *.workers.dev URL
npx wrangler secret put COACH_PASSWORD     # coach sign-in password (do this before sharing the URL)
```

After a schema change, add a new numbered file in `migrations/` (e.g. `0002_something.sql`) and run `npm run db:remote`.
