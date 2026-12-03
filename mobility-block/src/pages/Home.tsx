import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { clearCoachKey, deviceLink, setCoachKey } from "../lib/coachKey";
import { TEMPLATES } from "../lib/exercises";
import { linkProps, navigate } from "../lib/router";
import type { PlanStats, PlanSummary } from "../lib/types";
import { Icon } from "../components/Icon";
import { Toaster, copyText, toast } from "../components/Toast";

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** "Dec 7 - Dec 13": the coming Monday to Sunday, as a sensible default for a weekly plan. */
function nextWeekRange() {
  const d = new Date();
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  const end = new Date(d);
  end.setDate(d.getDate() + 6);
  const f = (x: Date) => x.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${f(d)} - ${f(end)}`;
}

export function Brand() {
  return (
    <a className="brand" {...linkProps("/")}>
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      Mobility Block
    </a>
  );
}

export function Home() {
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [owner, setOwner] = useState<boolean | null>(null);
  const [passwordMode, setPasswordMode] = useState(false);
  const [statsFor, setStatsFor] = useState<PlanSummary | null>(null);

  const load = () =>
    api
      .list()
      .then(setPlans)
      .catch((e) => setError(e.message));

  const check = () =>
    api
      .me()
      .then(({ owner, passwordMode }) => {
        setPasswordMode(passwordMode);
        setOwner(owner);
        if (owner) load();
      })
      .catch((e) => {
        setOwner(true);
        setError(e.message);
      });

  useEffect(() => {
    check();
  }, []);

  const duplicate = async (id: string) => {
    const p = await api.duplicate(id);
    navigate(`/plan/${p.id}`);
  };

  const remove = async (p: PlanSummary) => {
    if (!confirm(`Delete “${p.title || "Untitled plan"}”? This can’t be undone.`)) return;
    setPlans((list) => list?.filter((x) => x.id !== p.id) ?? null);
    await api.remove(p.id).catch(() => load());
    toast("Plan deleted");
  };

  const signOut = () => {
    clearCoachKey();
    setPlans(null);
    setError("");
    setStatsFor(null);
    setCreating(false);
    setOwner(false);
    toast("Signed out");
  };

  if (owner === null) return <div className="page" />;

  if (!owner) {
    return (
      <div className="page">
        <header className="topbar">
          <Brand />
        </header>
        <section className="hero">
          <div className="hero-copy">
            <h1 className="hero-quote">You are going to be moving all your life; do it well.</h1>
            {passwordMode && <CoachSignIn onSignedIn={check} />}
          </div>
        </section>
        <Toaster />
      </div>
    );
  }

  return (
    <div className="page">
      <header className="topbar">
        <Brand />
        <div className="topbar-actions">
          {passwordMode && (
            <button
              className="btn btn-ghost"
              onClick={signOut}
              title="Sign out of this browser"
              aria-label="Sign out"
            >
              <Icon name="logout" size={16} /> <span className="hide-sm">Sign out</span>
            </button>
          )}
          <button className="btn btn-ink" onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} /> New plan
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <button className="btn btn-accent btn-lg" onClick={() => setCreating(true)}>
            Start a plan
          </button>
        </div>
      </section>

      <section className="ledger">
        <div className="ledger-head">
          <h2>Your plans</h2>
          {plans && plans.length > 0 && <span className="count">{plans.length}</span>}
        </div>

        {error && <p className="error-line">Couldn’t load your plans. {error}</p>}

        {!plans && !error && (
          <ul className="rows">
            {[0, 1, 2].map((i) => (
              <li key={i} className="row skeleton" />
            ))}
          </ul>
        )}

        {plans && plans.length === 0 && (
          <div className="empty">
            <div className="empty-lines" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <p>
              <strong>No plans yet.</strong> Start with a blank sheet or one of the ready-made
              splits — you can change everything.
            </p>
            <button className="btn btn-ink" onClick={() => setCreating(true)}>
              <Icon name="plus" size={16} /> New plan
            </button>
          </div>
        )}

        {plans && plans.length > 0 && (
          <ul className="rows">
            {plans.map((p, i) => (
              <li key={p.id} className="row" style={{ animationDelay: `${i * 40}ms` }}>
                <a className="row-main" {...linkProps(`/plan/${p.id}`)}>
                  <div className="row-title-wrap">
                    <span className="row-avatar" aria-hidden="true">
                      {(p.clientName || p.title || "P").slice(0, 2).toUpperCase()}
                    </span>
                    <div className="row-title-col">
                      <span className="row-client">{p.clientName || "No client yet"}</span>
                      <span className="row-title">{p.title || "Untitled plan"}</span>
                    </div>
                  </div>
                  <span className="row-days">
                    {p.phase && <em className="is-on">{p.phase}</em>}
                    {p.dateRange && <em>{p.dateRange}</em>}
                    {p.dayNames.map((d, j) => (
                      <em key={j}>{d || `Day ${j + 1}`}</em>
                    ))}
                  </span>
                </a>
                <span className="row-meta">
                  <span className="row-progress" title="Ticked off by the client">
                    <i>
                      <u style={{ transform: `scaleX(${p.exerciseCount ? p.doneCount / p.exerciseCount : 0})` }} />
                    </i>
                    {p.doneCount}/{p.exerciseCount} done
                  </span>
                  <button
                    className="row-views"
                    title="Visits to the client page (only you can see this)"
                    onClick={() => setStatsFor(p)}
                  >
                    <Icon name="eye" size={14} />
                    {p.views} {p.views === 1 ? "view" : "views"}
                    {p.lastViewedAt && <span> · {timeAgo(p.lastViewedAt)}</span>}
                  </button>
                  <span>Edited {timeAgo(p.updatedAt)}</span>
                </span>
                <span className="row-actions">
                  <button
                    className="icon-btn"
                    title="Visits"
                    aria-label="Visits"
                    onClick={() => setStatsFor(p)}
                  >
                    <Icon name="chart" />
                  </button>
                  <button
                    className="icon-btn"
                    title="Copy client link"
                    aria-label="Copy client link"
                    onClick={() => copyText(`${location.origin}/p/${p.id}`)}
                  >
                    <Icon name="link" />
                  </button>
                  <button
                    className="icon-btn"
                    title="Duplicate for another client"
                    aria-label="Duplicate"
                    onClick={() => duplicate(p.id)}
                  >
                    <Icon name="copy" />
                  </button>
                  <button
                    className="icon-btn danger"
                    title="Delete"
                    aria-label="Delete"
                    onClick={() => remove(p)}
                  >
                    <Icon name="trash" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <footer className="foot">
        <span>
          {passwordMode
            ? "You’re signed in as the coach on this browser."
            : "Plans are saved to this browser’s private coach key."}
        </span>
        <button
          className="link-btn"
          onClick={() =>
            copyText(deviceLink(), "Private link copied — open it on your other device")
          }
        >
          <Icon name="device" size={16} /> Use on another device
        </button>
      </footer>

      {creating && <NewPlanDialog onClose={() => setCreating(false)} />}
      {statsFor && <StatsDialog plan={statsFor} onClose={() => setStatsFor(null)} />}
      <Toaster />
    </div>
  );
}

function NewPlanDialog({ onClose }: { onClose: () => void }) {
  const [clientName, setClientName] = useState("");
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState("mobility-week");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const t = TEMPLATES.find((x) => x.id === template)!;
    try {
      const plan = await api.create({
        clientName: clientName.trim(),
        title: title.trim() || (t.id === "blank" ? "" : t.name),
        eyebrow: "",
        phase: t.phase,
        dateRange: nextWeekRange(),
        notes: "",
        days: t.days(),
      });
      navigate(`/plan/${plan.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="overlay" onMouseDown={onClose}>
      <form
        className="sheet"
        role="dialog"
        aria-label="New plan"
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2>New plan</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <div className="field-row">
          <label className="field">
            <span>Client</span>
            <input
              autoFocus
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Marta Ilić"
            />
          </label>
          <label className="field">
            <span>Plan name</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 8-week strength block"
            />
          </label>
        </div>
        <fieldset className="templates">
          <legend>Start from</legend>
          {TEMPLATES.map((t) => (
            <label key={t.id} className={`template ${template === t.id ? "is-on" : ""}`}>
              <input
                type="radio"
                name="template"
                value={t.id}
                checked={template === t.id}
                onChange={() => setTemplate(t.id)}
              />
              <strong>{t.name}</strong>
              <span>{t.blurb}</span>
            </label>
          ))}
        </fieldset>
        {error && <p className="error-line">{error}</p>}
        <div className="sheet-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-accent" disabled={busy}>
            {busy ? "Creating…" : "Create plan"}
          </button>
        </div>
      </form>
    </div>
  );
}

function CoachSignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) {
    return (
      <button className="link-btn coach-signin-toggle" onClick={() => setOpen(true)}>
        Sign in
      </button>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const { key } = await api.login(password);
      setCoachKey(key);
      onSignedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t sign in");
      setBusy(false);
    }
  };

  return (
    <form className="coach-signin" onSubmit={submit}>
      <label className="field">
        <span>Coach password</span>
        <input
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button className="btn btn-ink" type="submit" disabled={busy || !password}>
        {busy ? "Signing in…" : "Sign in"}
      </button>
      {error && <p className="error-line">{error}</p>}
    </form>
  );
}

const dayLabel = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/** Visits to one plan's client page. Only the coach can open this. */
function StatsDialog({ plan, onClose }: { plan: PlanSummary; onClose: () => void }) {
  const [stats, setStats] = useState<PlanStats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.stats(plan.id).then(setStats).catch((e) => setError(e.message));
  }, [plan.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const peak = Math.max(1, ...(stats?.days.map((d) => d.views) ?? [1]));
  const last14 = stats?.days.reduce((n, d) => n + d.views, 0) ?? 0;

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div
        className="sheet stats"
        role="dialog"
        aria-label="Plan visits"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <div>
            <p className="stats-sub">{plan.clientName || "No client yet"}</p>
            <h2>{plan.title || "Untitled plan"}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>

        {error && <p className="error-line">Couldn’t load visits. {error}</p>}
        {!stats && !error && <div className="stats-loading" />}

        {stats && (
          <>
            <div className="stat-tiles">
              <div className="stat-tile">
                <b>{stats.views}</b>
                <span>Total views</span>
              </div>
              <div className="stat-tile">
                <b>{stats.visitors}</b>
                <span>{stats.visitors === 1 ? "Device" : "Devices"}</span>
              </div>
              <div className="stat-tile">
                <b>{stats.lastViewedAt ? timeAgo(stats.lastViewedAt) : "Never"}</b>
                <span>Last opened</span>
              </div>
            </div>

            <div className="stats-chart">
              <div className="stats-chart-head">
                <span>Views per day, last 14 days</span>
                <span>{last14} total</span>
              </div>
              <div className="bars" role="img" aria-label={`Views per day over the last 14 days, ${last14} in total`}>
                {stats.days.map((d) => (
                  <div className="bar-col" key={d.day} title={`${dayLabel(d.day)}: ${d.views} ${d.views === 1 ? "view" : "views"}`}>
                    {d.views > 0 && <span className="bar-val">{d.views}</span>}
                    <i style={{ height: d.views ? `${Math.max(6, (d.views / peak) * 100)}%` : 0 }} />
                  </div>
                ))}
              </div>
              <div className="bars-axis">
                <span>{dayLabel(stats.days[0].day)}</span>
                <span>Today</span>
              </div>
            </div>

            <div className="stats-recent">
              <h3>Recent visits</h3>
              {stats.recent.length === 0 ? (
                <p className="stats-empty">
                  Nobody has opened the client link yet. Your own previews aren’t counted.
                </p>
              ) : (
                <ul>
                  {stats.recent.map((v, i) => (
                    <li key={i}>
                      <span>
                        {new Date(v.viewedAt).toLocaleString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="stats-where">
                        {[v.device, v.country].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="stats-note">
              Only you can see this. Opening the link again from the same device within 30
              minutes counts once.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
