import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { visitorId } from "../lib/coachKey";
import { videoUrl } from "../lib/exercises";
import { linkProps } from "../lib/router";
import type { Plan } from "../lib/types";
import { Icon } from "../components/Icon";

export function ClientView({ id }: { id: string }) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState("");
  const [active, setActive] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [syncError, setSyncError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    api
      .get(id)
      .then((p) => {
        setPlan(p);
        setDone(new Set(p.done));
        // Open on the first day that still has something left to do.
        const firstOpen = p.days.findIndex((d) => d.exercises.some((e) => !p.done.includes(e.id)));
        setActive(firstOpen === -1 ? 0 : firstOpen);
        document.title = `${p.title || "Training plan"}${p.clientName ? ` · ${p.clientName}` : ""}`;
        // Count the visit for the coach's stats. The coach's own previews aren't counted.
        if (!p.canEdit) api.view(id, visitorId()).catch(() => {});
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const sync = (next: Set<string>) => {
    setDone(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      api
        .progress(id, [...next])
        .then(() => setSyncError(false))
        .catch(() => setSyncError(true));
    }, 400);
  };

  const toggle = (exId: string) => {
    const next = new Set(done);
    if (next.has(exId)) next.delete(exId);
    else next.add(exId);
    sync(next);
  };

  if (error) {
    return (
      <main className="client">
        <div className="empty">
          <p>
            <strong>This plan isn’t available.</strong> Ask your coach for a fresh link.
          </p>
        </div>
      </main>
    );
  }

  if (!plan) {
    return (
      <main className="client">
        <div className="editor-skeleton">
          <i />
          <i />
          <i />
        </div>
      </main>
    );
  }

  const day = plan.days[Math.min(active, plan.days.length - 1)];
  const dayDone = day ? day.exercises.filter((e) => done.has(e.id)).length : 0;
  const footer = [plan.eyebrow, plan.phase].filter(Boolean).join(" · ");
  const footer2 = plan.title;

  return (
    <main className="client">
      {plan.canEdit && (
        <div className="coach-bar">
          <span>You’re seeing what your client sees.</span>
          <a {...linkProps(`/plan/${plan.id}`)}>
            <Icon name="edit" size={14} /> Edit plan
          </a>
        </div>
      )}

      <header className="client-head">
        {plan.eyebrow && <div className="eyebrow">{plan.eyebrow}</div>}
        <h1>{plan.title || "Training plan"}</h1>
        <div className="pills">
          {plan.phase && <span className="pill is-on">{plan.phase}</span>}
          <span className="pill">
            {plan.days.length} {plan.days.length === 1 ? "day" : "days"}
          </span>
          {plan.clientName && <span className="pill">for {plan.clientName}</span>}
        </div>
      </header>

      {plan.notes && (
        <div className="note">
          <b>From your coach</b>
          {plan.notes}
        </div>
      )}

      <div className="client-top print-hide">
        <button className="btn-quiet" onClick={() => window.print()}>
          <Icon name="print" size={14} /> Print
        </button>
        <button
          className="btn-quiet"
          onClick={() => {
            if (confirm("Uncheck everything this week?")) sync(new Set());
          }}
          disabled={done.size === 0}
        >
          Clear this week
        </button>
      </div>

      {plan.days.length > 1 && (
        <nav className="client-days print-hide" aria-label="Training days">
          {plan.days.map((d, i) => {
            const complete = d.exercises.length > 0 && d.exercises.every((e) => done.has(e.id));
            return (
              <button
                key={d.id}
                className={`${d === day ? "is-on" : ""} ${complete ? "is-complete" : ""}`}
                onClick={() => setActive(i)}
              >
                {d.name || `Day ${i + 1}`}
              </button>
            );
          })}
        </nav>
      )}

      {plan.days.map((d, di) => (
        <section key={d.id} className={`client-day ${d === day ? "is-active" : ""}`}>
          <div className="client-day-head">
            <div>
              <h2>{d.title || d.name || `Day ${di + 1}`}</h2>
              <p className="sub">
                {d.exercises.length === 0
                  ? "Nothing scheduled. Rest, walk, or check back later."
                  : d.note || `${d.exercises.length} movements`}
              </p>
            </div>
            {d === day && d.exercises.length > 0 && (
              <div className="day-progress-wrap print-hide">
                <span className={`day-count ${dayDone === d.exercises.length ? "is-complete" : ""}`}>
                  {dayDone}/{d.exercises.length}
                </span>
                <div className="day-progress-bar" aria-hidden="true">
                  <div
                    className="day-progress-fill"
                    style={{ width: `${(dayDone / d.exercises.length) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <ol className="client-list">
            {d.exercises.map((ex) => {
              const isDone = done.has(ex.id);
              return (
                <li key={ex.id} className={`ex ${isDone ? "done" : ""}`}>
                  <button
                    className="chk"
                    onClick={() => toggle(ex.id)}
                    aria-pressed={isDone}
                    aria-label={`Mark ${ex.name} done`}
                  >
                    <Icon name="check" size={15} />
                  </button>
                  <div className="ex-main">
                    <div className="name">
                      <a
                        className="yt"
                        href={videoUrl(ex)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Video for ${ex.name}`}
                      />
                      {ex.video ? (
                        <a className="name-link" href={ex.video} target="_blank" rel="noopener noreferrer">
                          {ex.name}
                        </a>
                      ) : (
                        <span>{ex.name}</span>
                      )}
                    </div>
                    {ex.sets && <div className="sets-text">{ex.sets}</div>}
                    {ex.cue && <div className="cue">{ex.cue}</div>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {syncError && (
        <p className="error-line print-hide">Couldn’t save your ticks. Check your connection — we’ll retry on the next tap.</p>
      )}

      <footer className="client-foot">
        {footer && <div>{footer}</div>}
        {footer2 && <div>{footer2}</div>}
      </footer>
    </main>
  );
}
