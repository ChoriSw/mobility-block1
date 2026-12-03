/** One movement. `sets` is free text in coach shorthand: "2x12", "2x45sec", "1x10/way", "1 round". */
export type Exercise = {
  id: string;
  name: string;
  sets: string;
  cue: string;
  /** Optional video URL. When empty, the client page links to a YouTube search for the name. */
  video: string;
};

/** A training day. `name` is the short tab label ("Mon"), `title` the session ("Upper Body Mobility"). */
export type Day = { id: string; name: string; title: string; note: string; exercises: Exercise[] };

export type PlanBody = {
  eyebrow: string;
  phase: string;
  dateRange: string;
  days: Day[];
};

export type Plan = {
  id: string;
  title: string;
  clientName: string;
  notes: string;
  eyebrow: string;
  phase: string;
  dateRange: string;
  days: Day[];
  done: string[];
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
};

export type PlanSummary = {
  id: string;
  title: string;
  clientName: string;
  phase: string;
  dateRange: string;
  updatedAt: string;
  dayCount: number;
  exerciseCount: number;
  doneCount: number;
  dayNames: string[];
  views: number;
  visitors: number;
  lastViewedAt: string | null;
};

export type PlanStats = {
  views: number;
  visitors: number;
  firstViewedAt: string | null;
  lastViewedAt: string | null;
  days: { day: string; views: number }[];
  recent: { viewedAt: string; device: string; country: string }[];
};

export type PlanDraft = Pick<Plan, "title" | "clientName" | "notes" | "eyebrow" | "phase" | "dateRange" | "days">;
