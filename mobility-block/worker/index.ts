import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import type { Day, Exercise, PlanBody } from "../src/lib/types";

type Env = { DB: D1Database; COACH_PASSWORD?: string };
const app = new Hono<{ Bindings: Env }>().basePath("/api");

// ---------- helpers ----------

const ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
function newId(len = 10) {
  const bytes = randomBytes(len);
  let out = "";
  for (const b of bytes) out += ID_ALPHABET[b % ID_ALPHABET.length];
  return out;
}

function hashKey(key: string) {
  return createHash("sha256").update(key).digest("hex");
}

/** Coach key comes from the browser; it must be long and random enough to act as a secret. */
function coachHash(req: Request): string | null {
  const key = req.headers.get("x-coach-key") ?? "";
  if (key.length < 24 || key.length > 128) return null;
  return hashKey(key);
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" ? (v as Record<string, unknown>) : {};

/** Only plain http(s) links are kept, so a saved "video" can never be a javascript: URL. */
function cleanUrl(v: unknown) {
  const raw = str(v, 500).trim();
  if (!raw) return "";
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

function cleanExercise(v: unknown): Exercise {
  const e = obj(v);
  return {
    id: str(e.id, 24) || newId(8),
    name: str(e.name, 120),
    sets: str(e.sets, 40),
    cue: str(e.cue, 600),
    video: cleanUrl(e.video),
  };
}

function cleanDay(v: unknown): Day {
  const d = obj(v);
  return {
    id: str(d.id, 24) || newId(8),
    name: str(d.name, 24),
    title: str(d.title, 120),
    note: str(d.note, 300),
    exercises: arr(d.exercises, 40).map(cleanExercise),
  };
}

function cleanBody(v: unknown): PlanBody {
  const b = obj(v);
  return {
    eyebrow: str(b.eyebrow, 80),
    phase: str(b.phase, 80),
    dateRange: str(b.dateRange, 80),
    days: arr(b.days, 14).map(cleanDay),
  };
}

function cleanDone(v: unknown): string[] {
  return [...new Set(arr(v, 600).filter((x): x is string => typeof x === "string" && x.length <= 24))];
}

// D1 stores the JSON columns as text.
type PlanRow = {
  id: string;
  coach_key_hash: string;
  title: string;
  client_name: string;
  notes: string;
  body: string;
  done: string;
  created_at: string;
  updated_at: string;
};

function parse<T>(text: string, fallback: T): T {
  try {
    return JSON.parse(text) as T;
  } catch {
    return fallback;
  }
}
const emptyBody: PlanBody = { eyebrow: "", phase: "", dateRange: "", days: [] };
const bodyOf = (row: PlanRow) => ({ ...emptyBody, ...parse<Partial<PlanBody>>(row.body, {}) });
const doneOf = (row: PlanRow) => parse<string[]>(row.done, []);

function toPublic(row: PlanRow, canEdit: boolean) {
  const body = bodyOf(row);
  return {
    id: row.id,
    title: row.title,
    clientName: row.client_name,
    notes: row.notes,
    eyebrow: body.eyebrow ?? "",
    phase: body.phase ?? "",
    dateRange: body.dateRange ?? "",
    days: body.days ?? [],
    done: doneOf(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    canEdit,
  };
}

type ViewTotals = { views: number; visitors: number; last_viewed_at: string | null };

function toSummary(row: PlanRow & Partial<ViewTotals>) {
  const body = bodyOf(row);
  const days = body.days ?? [];
  const ids = new Set(days.flatMap((d) => d.exercises.map((e) => e.id)));
  return {
    id: row.id,
    title: row.title,
    clientName: row.client_name,
    updatedAt: row.updated_at,
    dayCount: days.length,
    exerciseCount: ids.size,
    doneCount: doneOf(row).filter((id) => ids.has(id)).length,
    phase: body.phase ?? "",
    dateRange: body.dateRange ?? "",
    dayNames: days.map((d) => d.name).slice(0, 6),
    views: row.views ?? 0,
    visitors: row.visitors ?? 0,
    lastViewedAt: row.last_viewed_at ?? null,
  };
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * When COACH_PASSWORD is set, signing in with it gives the browser a fixed owner key
 * (an HMAC of the password). Any browser or device holding that key is the coach and
 * can manage every plan. Changing the password signs every browser out.
 */
function ownerKey(env: Env): string | null {
  const pw = env.COACH_PASSWORD;
  if (!pw) return null;
  return createHmac("sha256", pw).update("mobilityblock-owner-v1").digest("hex");
}

type Access = {
  hash: string | null;
  owner: boolean;
  /** Password mode: the owner manages all plans, and nobody else manages any. */
  passwordMode: boolean;
};

/**
 * Without a password, the coach key that created the earliest plan is the owner
 * (and the first visitor becomes the owner when there are no plans yet).
 */
async function access(req: Request, env: Env): Promise<Access> {
  const hash = coachHash(req);
  const token = ownerKey(env);
  if (token) {
    const key = req.headers.get("x-coach-key") ?? "";
    return { hash, owner: !!hash && safeEqual(key, token), passwordMode: true };
  }
  if (!hash) return { hash, owner: false, passwordMode: false };
  const first = await env.DB.prepare(
    "SELECT coach_key_hash AS hash FROM plans ORDER BY created_at ASC LIMIT 1",
  ).first<{ hash: string }>();
  return { hash, owner: !first || first.hash === hash, passwordMode: false };
}

/** Who may list, edit, duplicate or delete plans, and which plans they see. */
function canManage(a: Access) {
  return a.passwordMode ? a.owner : !!a.hash;
}
/** Bound as a parameter: NULL means "all plans" (password-mode owner), otherwise only this coach's. */
function scope(a: Access): string | null {
  return a.passwordMode ? null : a.hash;
}
function denied(a: Access) {
  return a.hash
    ? { error: "Only the coach can do this", status: 403 as const }
    : { error: "Missing coach key", status: 401 as const };
}

function deviceOf(ua: string) {
  if (/ipad|tablet/i.test(ua)) return "Tablet";
  if (/mobi|iphone|android/i.test(ua)) return "Phone";
  return ua ? "Computer" : "";
}

function countryName(code: unknown) {
  if (typeof code !== "string" || !code) return "";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

async function logLogin(env: Env, req: Request, ok: boolean) {
  const cf = (req as any).cf ?? {};
  const ua = req.headers.get("user-agent") ?? "";
  try {
    await env.DB.prepare(
      "INSERT INTO login_events (ip, country, device, user_agent, ok, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
    )
      .bind(
        req.headers.get("cf-connecting-ip") ?? "",
        countryName(cf.country),
        deviceOf(ua),
        ua.slice(0, 200),
        ok ? 1 : 0,
        new Date().toISOString(),
      )
      .run();
  } catch {
    // Logging must never block a sign-in.
  }
}

// ---------- routes ----------

app.get("/me", async (c) => {
  const a = await access(c.req.raw, c.env);
  return c.json({ owner: a.owner, passwordMode: a.passwordMode });
});

app.post("/login", async (c) => {
  const token = ownerKey(c.env);
  if (!token) return c.json({ error: "Sign-in isn't set up" }, 404);
  const input = obj(await c.req.json().catch(() => ({})));
  const password = str(input.password, 200);
  const ok = safeEqual(
    createHash("sha256").update(password).digest("hex"),
    createHash("sha256").update(c.env.COACH_PASSWORD ?? "").digest("hex"),
  );
  if (!ok) {
    await logLogin(c.env, c.req.raw, false);
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 800));
    return c.json({ error: "Wrong password" }, 401);
  }
  await logLogin(c.env, c.req.raw, true);
  return c.json({ key: token });
});

app.get("/logins", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!a.owner) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const { results } = await c.env.DB.prepare(
    "SELECT ip, country, device, ok, created_at FROM login_events ORDER BY created_at DESC LIMIT 20",
  ).all<{ ip: string; country: string; device: string; ok: number; created_at: string }>();
  return c.json(results);
});

app.get("/plans", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!canManage(a)) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const { results } = await c.env.DB.prepare(
    `SELECT p.*,
       (SELECT COUNT(*) FROM plan_views v WHERE v.plan_id = p.id) AS views,
       (SELECT COUNT(DISTINCT v.visitor_id) FROM plan_views v WHERE v.plan_id = p.id) AS visitors,
       (SELECT MAX(v.viewed_at) FROM plan_views v WHERE v.plan_id = p.id) AS last_viewed_at
     FROM plans p
     WHERE (?1 IS NULL OR p.coach_key_hash = ?1)
     ORDER BY p.updated_at DESC
     LIMIT 200`,
  )
    .bind(scope(a))
    .all<PlanRow & ViewTotals>();
  return c.json(results.map(toSummary));
});

app.post("/plans", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!a.owner || !a.hash) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const input = obj(await c.req.json().catch(() => ({})));
  const now = new Date().toISOString();
  const row = await c.env.DB.prepare(
    `INSERT INTO plans (id, coach_key_hash, title, client_name, notes, body, done, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, '[]', ?7, ?7) RETURNING *`,
  )
    .bind(
      newId(),
      a.hash,
      str(input.title, 120),
      str(input.clientName, 120),
      str(input.notes, 4000),
      JSON.stringify(cleanBody(input)),
      now,
    )
    .first<PlanRow>();
  return c.json(toPublic(row!, true), 201);
});

app.get("/plans/:id", async (c) => {
  const row = await c.env.DB.prepare("SELECT * FROM plans WHERE id = ?1 LIMIT 1")
    .bind(c.req.param("id"))
    .first<PlanRow>();
  if (!row) return c.json({ error: "Plan not found" }, 404);
  const a = await access(c.req.raw, c.env);
  const canEdit = a.passwordMode ? a.owner : a.hash === row.coach_key_hash;
  return c.json(toPublic(row, canEdit));
});

app.put("/plans/:id", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!canManage(a)) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const input = obj(await c.req.json().catch(() => ({})));
  const row = await c.env.DB.prepare(
    `UPDATE plans SET title = ?1, client_name = ?2, notes = ?3, body = ?4, updated_at = ?5
     WHERE id = ?6 AND (?7 IS NULL OR coach_key_hash = ?7) RETURNING *`,
  )
    .bind(
      str(input.title, 120),
      str(input.clientName, 120),
      str(input.notes, 4000),
      JSON.stringify(cleanBody(input)),
      new Date().toISOString(),
      c.req.param("id"),
      scope(a),
    )
    .first<PlanRow>();
  if (!row) return c.json({ error: "Plan not found" }, 404);
  return c.json(toPublic(row, true));
});

// The client page ticks movements off. Anyone holding the share link can do this,
// which is the point: the link is the client's access. The coach's own previews
// never write, so previewing a plan cannot pollute the client's progress.
app.put("/plans/:id/progress", async (c) => {
  const id = c.req.param("id");
  const input = obj(await c.req.json().catch(() => ({})));

  const row = await c.env.DB.prepare("SELECT done, coach_key_hash FROM plans WHERE id = ?1 LIMIT 1")
    .bind(id)
    .first<{ done: string; coach_key_hash: string }>();
  if (!row) return c.json({ error: "Plan not found" }, 404);

  const a = await access(c.req.raw, c.env);
  const isCoach = a.passwordMode ? a.owner : a.hash === row.coach_key_hash;
  if (isCoach) return c.json({ done: parse<string[]>(row.done, []) });

  // Merge instead of replace: keep what is already stored, add what this device
  // ticked, and drop only what this device explicitly unticked. Two devices no
  // longer overwrite each other.
  const incoming = cleanDone(input.done);
  const removed = new Set(cleanDone(input.removed));
  const next = [...new Set([...parse<string[]>(row.done, []), ...incoming])].filter(
    (x) => !removed.has(x),
  );

  const updated = await c.env.DB.prepare("UPDATE plans SET done = ?1 WHERE id = ?2 RETURNING done")
    .bind(JSON.stringify(next), id)
    .first<{ done: string }>();
  return c.json({ done: parse<string[]>(updated!.done, []) });
});

// The client page reports that it was opened. The coach's own previews aren't counted,
// and reopening within 30 minutes from the same browser counts once.
app.post("/plans/:id/view", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare("SELECT id, coach_key_hash FROM plans WHERE id = ?1 LIMIT 1")
    .bind(id)
    .first<{ id: string; coach_key_hash: string }>();
  if (!row) return c.json({ error: "Plan not found" }, 404);

  const a = await access(c.req.raw, c.env);
  const isCoach = a.passwordMode ? a.owner : a.hash === row.coach_key_hash;
  if (isCoach) return c.json({ counted: false });

  const input = obj(await c.req.json().catch(() => ({})));
  const visitor = str(input.visitor, 64);
  const ua = c.req.header("user-agent") ?? "";
  const cf = (c.req.raw as any).cf ?? {};
  const now = new Date();

  // Reopening within 30 minutes from the same browser counts once.
  if (visitor) {
    const cutoff = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
    const recent = await c.env.DB.prepare(
      "SELECT id FROM plan_views WHERE plan_id = ?1 AND visitor_id = ?2 AND viewed_at >= ?3 LIMIT 1",
    )
      .bind(id, visitor, cutoff)
      .first();
    if (recent) return c.json({ counted: false });
  }

  await c.env.DB.prepare(
    "INSERT INTO plan_views (plan_id, visitor_id, device, country, viewed_at) VALUES (?1, ?2, ?3, ?4, ?5)",
  )
    .bind(id, visitor, deviceOf(ua), countryName(cf.country), now.toISOString())
    .run();

  return c.json({ counted: true });
});

// Visit stats for one plan. Coach only.
app.get("/plans/:id/stats", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!canManage(a)) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const id = c.req.param("id");
  const plan = await c.env.DB.prepare(
    "SELECT id FROM plans WHERE id = ?1 AND (?2 IS NULL OR coach_key_hash = ?2) LIMIT 1",
  )
    .bind(id, scope(a))
    .first();
  if (!plan) return c.json({ error: "Plan not found" }, 404);

  const totals = await c.env.DB.prepare(
    `SELECT COUNT(*) AS views, COUNT(DISTINCT visitor_id) AS visitors,
            MIN(viewed_at) AS firstViewedAt, MAX(viewed_at) AS lastViewedAt
     FROM plan_views WHERE plan_id = ?1`,
  )
    .bind(id)
    .first<{
      views: number;
      visitors: number;
      firstViewedAt: string | null;
      lastViewedAt: string | null;
    }>();

  // Daily counts for the last 14 days, by UTC day.
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - 13);
  const { results: perDay } = await c.env.DB.prepare(
    `SELECT substr(viewed_at, 1, 10) AS day, COUNT(*) AS views
     FROM plan_views WHERE plan_id = ?1 AND viewed_at >= ?2 GROUP BY day`,
  )
    .bind(id, since.toISOString())
    .all<{ day: string; views: number }>();
  const byDay = new Map(perDay.map((d) => [d.day, d.views]));
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    return { day: key, views: byDay.get(key) ?? 0 };
  });

  const { results: recent } = await c.env.DB.prepare(
    `SELECT viewed_at AS viewedAt, device, country FROM plan_views
     WHERE plan_id = ?1 ORDER BY viewed_at DESC LIMIT 15`,
  )
    .bind(id)
    .all();

  return c.json({ ...totals, days, recent });
});

app.post("/plans/:id/duplicate", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!canManage(a) || !a.hash) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const src = await c.env.DB.prepare(
    "SELECT * FROM plans WHERE id = ?1 AND (?2 IS NULL OR coach_key_hash = ?2) LIMIT 1",
  )
    .bind(c.req.param("id"), scope(a))
    .first<PlanRow>();
  if (!src) return c.json({ error: "Plan not found" }, 404);
  const now = new Date().toISOString();
  const row = await c.env.DB.prepare(
    `INSERT INTO plans (id, coach_key_hash, title, client_name, notes, body, done, created_at, updated_at)
     VALUES (?1, ?2, ?3, '', ?4, ?5, '[]', ?6, ?6) RETURNING *`,
  )
    .bind(
      newId(),
      a.hash,
      src.title ? `${src.title} (copy)`.slice(0, 120) : "",
      src.notes,
      src.body,
      now,
    )
    .first<PlanRow>();
  return c.json(toPublic(row!, true), 201);
});

app.delete("/plans/:id", async (c) => {
  const a = await access(c.req.raw, c.env);
  if (!canManage(a)) {
    const d = denied(a);
    return c.json({ error: d.error }, d.status);
  }
  const deleted = await c.env.DB.prepare(
    "DELETE FROM plans WHERE id = ?1 AND (?2 IS NULL OR coach_key_hash = ?2) RETURNING id",
  )
    .bind(c.req.param("id"), scope(a))
    .first();
  if (!deleted) return c.json({ error: "Plan not found" }, 404);
  return c.json({ ok: true });
});

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Something went wrong" }, 500);
});

export default app;
