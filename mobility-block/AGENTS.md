# AGENTS.md

## What this is
Mobility Block: coaches write weekly workout plans and send clients one link. Single-page React app with a small Cloudflare Worker API and a D1 (SQLite) database.

## Layout
- `src/main.tsx`, `src/App.tsx`: entry point and path-based routing (`/`, `/plan/:id`, `/p/:id`). Router is `src/lib/router.ts` (pushState + popstate; `linkProps()` for internal links). No router library.
- `src/pages/Home.tsx` (landing, plans list, new-plan dialog, exports `Brand`), `Editor.tsx` (debounced autosave 700 ms), `ClientView.tsx` (ticks debounced 400 ms to `PUT /api/plans/:id/progress`).
- `src/components/`: `Icon`, `Toast`, `ExercisePicker`.
- `src/lib/`: `api.ts` (fetch wrapper, always sends `x-coach-key`), `coachKey.ts`, `exercises.ts`, `types.ts` (shared `Exercise`/`Day`/`PlanBody` types; the Worker imports them too).
- `worker/index.ts`: Hono app, `basePath("/api")`, raw SQL against D1 (`env.DB`). All input passes through the `clean*` sanitizers.
- `migrations/`: numbered SQL files for D1. Never edit applied migrations; add a new one.
- `wrangler.jsonc`: assets + D1 binding. `run_worker_first: ["/api/*"]` so only API calls hit the Worker; `not_found_handling: single-page-application` serves `index.html` for `/plan/*` and `/p/*`.

## Data model
`plans` table plus `plan_views` (one row per client-page open, cascade-deleted). Plan structure (days -> exercises) lives in the `body` JSON text column. `done` is a JSON array of ticked exercise ids. Timestamps are ISO-8601 UTC text.

## Decisions worth knowing
- **No accounts.** A random coach key lives in localStorage; the server stores only its SHA-256 and scopes list/update/delete/duplicate to it. `GET /plans/:id` is public and returns `canEdit`.
- **Single owner.** If the `COACH_PASSWORD` secret is set, `POST /api/login` returns an owner key (HMAC of the password) that can manage every plan from any device. Without it, the coach key that created the earliest plan is the owner.
- **Visit stats**: client page calls `POST /api/plans/:id/view` with an anonymous visitor id; coach previews aren't counted; same browser counts once per 30 min. Country comes from Cloudflare (`request.cf.country`).
- **Sets are free text** (`"2x12"`, `"2x45sec"`). **Video links**: empty falls back to a YouTube search; the server keeps only http(s) URLs.
- Client page visual language mirrors the coach's original HTML handout. Keep it consistent.

## Conventions
- Plain CSS with variables in `src/styles.css`. No Tailwind.
- Secrets (`COACH_PASSWORD`) via `wrangler secret put`, or `.dev.vars` locally.
