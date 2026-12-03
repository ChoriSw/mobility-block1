import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { makeDay, makeExercise, uid } from "../lib/exercises";
import { linkProps, navigate } from "../lib/router";
import type { Day, Exercise, Plan, PlanDraft } from "../lib/types";
import { Icon } from "../components/Icon";
import { ExercisePicker } from "../components/ExercisePicker";
import { Toaster, copyText } from "../components/Toast";
import { Brand } from "./Home";

type Status = "idle" | "saving" | "saved" | "error";

function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function Editor({ id }: { id: string }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [activeDay, setActiveDay] = useState(0);
  const [picking, setPicking] = useState(false);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<PlanDraft | null>(null);

  useEffect(() => {
    api
      .get(id)
      .then((p) => {
        setPlan(p);
        setDraft({
          title: p.title,
          clientName: p.clientName,
          notes: p.notes,
          eyebrow: p.eyebrow,
          phase: p.phase,
          dateRange: "",
          days: p.days,
        });
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const save = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const body = pending.current;
    if (!body) return;
    pending.current = null;
    setStatus("saving");
    try {
      await api.update(id, body);
      setStatus(pending.current ? "saving" : "saved");
    } catch {
      pending.current = pending.current ?? body;
      setStatus("error");
    }
  }, [id]);

  const change = (fn: (d: PlanDraft) => PlanDraft) => {
    setDraft((d) => {
      if (!d) return d;
      const next = fn(d);
      pending.current = next;
      return next;
    });
    setStatus("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 700);
  };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current) {
        save();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      if (pending.current) save();
    };
  }, [save]);

  if (error) {
    return (
      <div className="page">
        <header className="topbar">
          <Brand />
        </header>
        <div className="empty">
          <p>
            <strong>Plan not found.</strong> It may have been deleted.
          </p>
          <a className="btn btn-ink" {...linkProps("/")}>
            Back to plans
          </a>
        </div>
      </div>
    );
  }

  if (!plan || !draft) {
    return (
      <div className="page">
        <header className="topbar">
          <Brand />
        </header>
        <div className="editor-skeleton">
          <i />
          <i />
          <i />
        </div>
      </div>
    );
  }

  if (!plan.canEdit) {
    return (
      <div className="page">
        <header className="topbar">
          <Brand />
        </header>
        <div className="empty">
          <p>
            <strong>This plan belongs to another coach.</strong> You can still view the client page.
          </p>
          <a className="btn btn-ink" {...linkProps(`/p/${id}`)}>
            Open client view
          </a>
        </div>
      </div>
    );
  }

  const days = draft.days;
  const dayIndex = Math.min(activeDay, Math.max(days.length - 1, 0));
  const day: Day | undefined = days[dayIndex];
  const shareUrl = `${location.origin}/p/${id}`;

  const updateDay = (dayId: string, fn: (d: Day) => Day) =>
    change((d) => ({ ...d, days: d.days.map((x) => (x.id === dayId ? fn(x) : x)) }));

  const updateExercise = (exId: string, fn: (e: Exercise) => Exercise) =>
    day && updateDay(day.id, (d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === exId ? fn(e) : e)) }));

  const addDay = () => {
    const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    change((d) => {
      const used = new Set(d.days.map((x) => x.name));
      const name = WEEK.find((w) => !used.has(w)) ?? `Day ${d.days.length + 1}`;
      return { ...d, days: [...d.days, makeDay(name)] };
    });
    setActiveDay(days.length);
  };

  const duplicateDay = () => {
    if (!day) return;
    const copy: Day = {
      ...day,
      id: uid(),
      name: `${day.name} copy`,
      exercises: day.exercises.map((e) => ({ ...e, id: uid() })),
    };
    change((d) => {
      const next = d.days.slice();
      next.splice(dayIndex + 1, 0, copy);
      return { ...d, days: next };
    });
    setActiveDay(dayIndex + 1);
  };

  const deleteDay = () => {
    if (!day) return;
    if (day.exercises.length && !confirm(`Delete ${day.name || "this day"} and its exercises?`)) return;
    change((d) => ({ ...d, days: d.days.filter((x) => x.id !== day.id) }));
    setActiveDay(Math.max(0, dayIndex - 1));
  };

  const moveDay = (dir: -1 | 1) => {
    change((d) => ({ ...d, days: move(d.days, dayIndex, dayIndex + dir) }));
    setActiveDay(Math.min(Math.max(0, dayIndex + dir), days.length - 1));
  };

  const back = async () => {
    await save();
    navigate("/");
  };

  return (
    <div className="page page-editor">
      <header className="topbar topbar-sticky">
        <button className="link-btn" onClick={back}>
          <Icon name="back" size={16} /> Plans
        </button>
        <span className={`save-status is-${status}`}>
          {status === "saving" && "Saving…"}
          {status === "saved" && "Saved"}
          {status === "error" && (
            <button className="link-btn" onClick={save}>
              Not saved — retry
            </button>
          )}
        </span>
        <div className="topbar-actions">
          <a className="btn btn-ghost" href={`/p/${id}`} target="_blank" rel="noreferrer">
            <Icon name="eye" size={16} /> <span className="hide-sm">Preview</span>
          </a>
          <button className="btn btn-accent" onClick={() => copyText(shareUrl, "Client link copied")}>
            <Icon name="link" size={16} /> <span className="hide-sm">Copy client link</span>
          </button>
        </div>
      </header>

      <section className="plan-head">
        <input
          className="plan-eyebrow"
          value={draft.eyebrow}
          onChange={(e) => change((d) => ({ ...d, eyebrow: e.target.value }))}
          placeholder="PROGRAM OR BRAND NAME"
          aria-label="Program name"
        />
        <input
          className="plan-title"
          value={draft.title}
          onChange={(e) => change((d) => ({ ...d, title: e.target.value }))}
          placeholder="Untitled plan"
          aria-label="Plan name"
        />
        <label className="plan-for">
          <span>for</span>
          <input
            value={draft.clientName}
            onChange={(e) => change((d) => ({ ...d, clientName: e.target.value }))}
            placeholder="client name"
            aria-label="Client name"
            size={Math.max(draft.clientName.length, 11)}
          />
        </label>
        <div className="pills">
          <input
            className="pill is-on"
            value={draft.phase}
            onChange={(e) => change((d) => ({ ...d, phase: e.target.value }))}
            placeholder="Phase, e.g. Tier 1.0 - Mobility"
            aria-label="Phase"
            size={Math.max(draft.phase.length, 12)}
          />
          <span className="pill is-static">
            {days.length} {days.length === 1 ? "day" : "days"}
          </span>
        </div>
      </section>

      <nav className="day-tabs" aria-label="Training days">
        {days.map((d, i) => (
          <button
            key={d.id}
            className={`day-tab ${i === dayIndex ? "is-on" : ""}`}
            onClick={() => setActiveDay(i)}
          >
            {d.name || `Day ${i + 1}`}
          </button>
        ))}
        <button className="day-tab day-tab-add" onClick={addDay}>
          <Icon name="plus" size={14} /> Day
        </button>
      </nav>

      {!day && (
        <div className="empty">
          <p>
            <strong>No training days.</strong> Add one to start writing.
          </p>
          <button className="btn btn-ink" onClick={addDay}>
            <Icon name="plus" size={16} /> Add a day
          </button>
        </div>
      )}

      {day && (
        <section className="day" key={day.id}>
          <div className="day-head">
            <input
              className="day-name"
              value={day.name}
              onChange={(e) => updateDay(day.id, (d) => ({ ...d, name: e.target.value }))}
              placeholder="Mon"
              aria-label="Day label"
              size={Math.max(day.name.length, 3)}
            />
            <input
              className="day-title"
              value={day.title}
              onChange={(e) => updateDay(day.id, (d) => ({ ...d, title: e.target.value }))}
              placeholder="Session, e.g. Upper Body Mobility"
              aria-label="Session title"
            />
            <div className="day-tools">
              <button className="icon-btn" title="Move day left" aria-label="Move day left" onClick={() => moveDay(-1)} disabled={dayIndex === 0}>
                <Icon name="back" />
              </button>
              <button className="icon-btn" title="Move day right" aria-label="Move day right" onClick={() => moveDay(1)} disabled={dayIndex === days.length - 1}>
                <span style={{ display: "inline-flex", transform: "scaleX(-1)" }}>
                  <Icon name="back" />
                </span>
              </button>
              <button className="icon-btn" title="Duplicate day" aria-label="Duplicate day" onClick={duplicateDay}>
                <Icon name="copy" />
              </button>
              <button className="icon-btn danger" title="Delete day" aria-label="Delete day" onClick={deleteDay}>
                <Icon name="trash" />
              </button>
            </div>
          </div>

          <input
            className="day-note"
            value={day.note}
            onChange={(e) => updateDay(day.id, (d) => ({ ...d, note: e.target.value }))}
            placeholder="One line for the day, e.g. Quality over speed."
            aria-label="Day note"
          />

          <ol className="exercises">
            {day.exercises.map((ex, i) => (
              <ExerciseCard
                key={ex.id}
                ex={ex}
                index={i}
                total={day.exercises.length}
                onChange={(fn) => updateExercise(ex.id, fn)}
                onMove={(dir) =>
                  updateDay(day.id, (d) => ({ ...d, exercises: move(d.exercises, i, i + dir) }))
                }
                onRemove={() =>
                  updateDay(day.id, (d) => ({ ...d, exercises: d.exercises.filter((e) => e.id !== ex.id) }))
                }
              />
            ))}
          </ol>

          <button className="add-exercise" onClick={() => setPicking(true)}>
            <Icon name="plus" /> Add exercise
          </button>
        </section>
      )}

      <section className="notes">
        <label htmlFor="plan-notes">Coach notes</label>
        <textarea
          id="plan-notes"
          value={draft.notes}
          onChange={(e) => change((d) => ({ ...d, notes: e.target.value }))}
          placeholder="Shown at the top of the client page. E.g. Need a swap? Message me before the session."
          rows={4}
        />
      </section>

      {picking && day && (
        <ExercisePicker
          onClose={() => setPicking(false)}
          onPick={(name) => {
            updateDay(day.id, (d) => ({ ...d, exercises: [...d.exercises, makeExercise(name)] }));
            setPicking(false);
          }}
        />
      )}
      <Toaster />
    </div>
  );
}

/** Accepts "youtu.be/abc" or a full link. Returns "" for empty, null when it isn't a usable http(s) link. */
function normalizeUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    if (!u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function ExerciseCard({
  ex,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  ex: Exercise;
  index: number;
  total: number;
  onChange: (fn: (e: Exercise) => Exercise) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [bad, setBad] = useState(false);

  const startEdit = () => {
    setText(ex.video);
    setBad(false);
    setEditing(true);
  };
  const commit = () => {
    const url = normalizeUrl(text);
    if (url === null) {
      setBad(true);
      return;
    }
    if (url !== ex.video) onChange((x) => ({ ...x, video: url }));
    setEditing(false);
  };

  return (
    <li className="ex-card">
      <span className="ex-num">{String(index + 1).padStart(2, "0")}</span>
      <div className="ex-body">
        <div className="ex-name-row">
          {ex.video ? (
            <a className="yt" href={ex.video} target="_blank" rel="noreferrer" title="Open video" aria-label="Open video" />
          ) : (
            <button className="yt" onClick={startEdit} title="Add a video link" aria-label="Add a video link" />
          )}
          <input
            className="ex-name"
            value={ex.name}
            onChange={(e) => onChange((x) => ({ ...x, name: e.target.value }))}
            placeholder="Exercise name"
            aria-label="Exercise name"
          />
        </div>
        <input
          className="ex-sets"
          value={ex.sets}
          onChange={(e) => onChange((x) => ({ ...x, sets: e.target.value }))}
          placeholder="2x12"
          aria-label="Sets and reps"
          size={Math.max(ex.sets.length, 5)}
        />
        <input
          className="ex-cue"
          value={ex.cue}
          onChange={(e) => onChange((x) => ({ ...x, cue: e.target.value }))}
          placeholder="Cue, load or tempo, e.g. 5-10lbs. Slow on the way down"
          aria-label="Coaching cue"
        />
        {editing ? (
          <div className="ex-video-edit">
            <input
              className="ex-video"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setBad(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commit();
                } else if (e.key === "Escape") {
                  setEditing(false);
                }
              }}
              onBlur={() => {
                if (normalizeUrl(text) !== null) commit();
                else setEditing(false);
              }}
              placeholder="Paste a YouTube link and press Enter"
              aria-label="Video link"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              autoFocus
            />
            <span className={`ex-video-hint ${bad ? "is-bad" : ""}`}>
              {bad ? "That doesn’t look like a link" : "Enter to save · Esc to cancel · empty removes it"}
            </span>
          </div>
        ) : ex.video ? (
          <div className="ex-video-row">
            <a className="ex-video-link" href={ex.video} target="_blank" rel="noreferrer">
              <Icon name="link" size={13} /> {ex.name || "Video"}
            </a>
            <button className="link-btn" onClick={startEdit}>
              Change
            </button>
            <button className="link-btn" onClick={() => onChange((x) => ({ ...x, video: "" }))}>
              Remove
            </button>
          </div>
        ) : (
          <button className="link-btn ex-video-btn" onClick={startEdit}>
            <Icon name="link" size={13} /> Add video link
          </button>
        )}
      </div>
      <div className="ex-tools">
        <button className="icon-btn" aria-label="Move up" onClick={() => onMove(-1)} disabled={index === 0}>
          <Icon name="up" />
        </button>
        <button className="icon-btn" aria-label="Move down" onClick={() => onMove(1)} disabled={index === total - 1}>
          <Icon name="down" />
        </button>
        <button className="icon-btn danger" aria-label="Remove exercise" onClick={onRemove}>
          <Icon name="x" />
        </button>
      </div>
    </li>
  );
}
