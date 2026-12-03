import { useEffect, useMemo, useRef, useState } from "react";
import { LIBRARY, MUSCLES } from "../lib/exercises";
import { Icon } from "./Icon";

export function ExercisePicker({
  onPick,
  onClose,
}: {
  onPick: (name: string, muscle: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<string>("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    return LIBRARY.filter(
      (e) => (!muscle || e.muscle === muscle) && (!term || e.name.toLowerCase().includes(term)),
    );
  }, [q, muscle]);

  const custom = q.trim();
  const exact = results.some((r) => r.name.toLowerCase() === custom.toLowerCase());

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div
        className="sheet picker"
        role="dialog"
        aria-label="Add exercise"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sheet-head">
          <h2>Add exercise</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" />
          </button>
        </div>
        <label className="search">
          <Icon name="search" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search or type a custom exercise"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (results[0] && (exact || !custom)) onPick(results[0].name, results[0].muscle);
                else if (custom) onPick(custom, muscle);
              }
            }}
          />
        </label>
        <div className="chips">
          <button className={`chip ${muscle === "" ? "is-on" : ""}`} onClick={() => setMuscle("")}>
            All
          </button>
          {MUSCLES.map((m) => (
            <button
              key={m}
              className={`chip ${muscle === m ? "is-on" : ""}`}
              onClick={() => setMuscle(muscle === m ? "" : m)}
            >
              {m}
            </button>
          ))}
        </div>
        <ul className="picker-list">
          {custom && !exact && (
            <li>
              <button className="picker-item is-custom" onClick={() => onPick(custom, muscle)}>
                <span>
                  <Icon name="plus" size={16} /> Add “{custom}”
                </span>
                <em>custom</em>
              </button>
            </li>
          )}
          {results.map((r) => (
            <li key={r.name}>
              <button className="picker-item" onClick={() => onPick(r.name, r.muscle)}>
                <span>{r.name}</span>
                <em>{r.muscle}</em>
              </button>
            </li>
          ))}
          {results.length === 0 && !custom && <li className="picker-empty">No matches.</li>}
        </ul>
      </div>
    </div>
  );
}
