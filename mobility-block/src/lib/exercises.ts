import type { Day, Exercise } from "./types";

export const MUSCLES = ["Mobility", "Chest", "Back", "Shoulders", "Legs", "Glutes", "Arms", "Core", "Cardio"] as const;

export const LIBRARY: { name: string; muscle: (typeof MUSCLES)[number] }[] = [
  { name: "Spinal Hygiene", muscle: "Mobility" },
  { name: "Prone Swimmers", muscle: "Mobility" },
  { name: "Wrist CARs", muscle: "Mobility" },
  { name: "Hip CARs", muscle: "Mobility" },
  { name: "Shoulder CARs", muscle: "Mobility" },
  { name: "90/90 Hip Switches", muscle: "Mobility" },
  { name: "Cat-Cow", muscle: "Mobility" },
  { name: "World's Greatest Stretch", muscle: "Mobility" },
  { name: "Couch Stretch", muscle: "Mobility" },
  { name: "Thoracic Open Book", muscle: "Mobility" },
  { name: "Deep Squat Hold", muscle: "Mobility" },
  { name: "Jefferson Curl", muscle: "Mobility" },
  { name: "Band Assisted Shoulder Extension", muscle: "Mobility" },
  { name: "Barbell Bench Press", muscle: "Chest" },
  { name: "Incline Dumbbell Press", muscle: "Chest" },
  { name: "Cable Crossover", muscle: "Chest" },
  { name: "Push-up", muscle: "Chest" },
  { name: "Dip Hold Rotations", muscle: "Chest" },
  { name: "Deadlift", muscle: "Back" },
  { name: "Pull-up", muscle: "Back" },
  { name: "Lat Pulldown", muscle: "Back" },
  { name: "Barbell Row", muscle: "Back" },
  { name: "Seated Cable Row", muscle: "Back" },
  { name: "Incline Bench DB Lat Pullover Iso", muscle: "Back" },
  { name: "Face Pull", muscle: "Shoulders" },
  { name: "Overhead Press", muscle: "Shoulders" },
  { name: "Lateral Raise", muscle: "Shoulders" },
  { name: "Prone Weighted ER into BW Raise", muscle: "Shoulders" },
  { name: "Back Squat", muscle: "Legs" },
  { name: "Goblet Squat", muscle: "Legs" },
  { name: "Leg Press", muscle: "Legs" },
  { name: "Bulgarian Split Squat", muscle: "Legs" },
  { name: "Walking Lunge", muscle: "Legs" },
  { name: "Tibialis Raise", muscle: "Legs" },
  { name: "Standing Calf Raise", muscle: "Legs" },
  { name: "Romanian Deadlift", muscle: "Glutes" },
  { name: "Hip Thrust", muscle: "Glutes" },
  { name: "Glute Bridge", muscle: "Glutes" },
  { name: "Copenhagen Plank", muscle: "Glutes" },
  { name: "Hammer Curl", muscle: "Arms" },
  { name: "Cable Triceps Pushdown", muscle: "Arms" },
  { name: "Plank", muscle: "Core" },
  { name: "Dead Bug", muscle: "Core" },
  { name: "Pallof Press", muscle: "Core" },
  { name: "Hanging Knee Raise", muscle: "Core" },
  { name: "Farmer's Carry", muscle: "Core" },
  { name: "Rowing Machine", muscle: "Cardio" },
  { name: "Assault Bike", muscle: "Cardio" },
  { name: "Incline Treadmill Walk", muscle: "Cardio" },
];

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function makeExercise(name: string, sets = "2x10", cue = ""): Exercise {
  return { id: uid(), name, sets, cue, video: "" };
}

export function makeDay(name: string, title = "", exercises: Exercise[] = [], note = ""): Day {
  return { id: uid(), name, title, note, exercises };
}

/** Where the little play button points when the coach hasn't set a video. */
export function videoUrl(ex: Pick<Exercise, "name" | "video">) {
  return ex.video || `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} exercise`)}`;
}

const E = makeExercise;

export type Template = {
  id: string;
  name: string;
  blurb: string;
  phase: string;
  days: () => Day[];
};

export const TEMPLATES: Template[] = [
  {
    id: "mobility-week",
    name: "Mobility week",
    blurb: "Mon–Fri, one area per day. Upper body is filled in.",
    phase: "Tier 1.0 - Mobility",
    days: () => [
      makeDay(
        "Mon",
        "Upper Body Mobility",
        [
          E("Spinal Hygiene", "1 round", "Perform until comfortable"),
          E("Prone Swimmers", "2x12", "Slow all the way around. Arms stay off the floor"),
          E("Incline Bench DB Lat Pullover Iso", "2x45sec", "5-10lbs. Hold at the deepest point you can breathe in"),
          E("Band Assisted Shoulder Extension", "2x12", "Let the band take the arm behind you"),
          E("Dip Hold Rotations", "2x10/side", "Lock the elbows, then rotate through the shoulder"),
          E("Prone Weighted ER into BW Raise", "2x10/arm", "1-5lbs. Rotate first, then lift"),
          E("Wrist CARs", "1x10/way", "Biggest circle the wrist will make"),
        ],
        "Quality over speed.",
      ),
      makeDay("Tue", "Lower Body Mobility"),
      makeDay("Wed", "Spine & Hips"),
      makeDay("Thu", "Upper Body Mobility"),
      makeDay("Fri", "Lower Body Mobility"),
    ],
  },
  {
    id: "full-body",
    name: "Full body ×3",
    blurb: "Three whole-body strength days. Good for beginners.",
    phase: "Strength",
    days: () => [
      makeDay("Mon", "Full Body A", [
        E("Goblet Squat", "3x8", "Elbows inside the knees at the bottom"),
        E("Push-up", "3x10", "Body in one line. Elevate the hands if needed"),
        E("Seated Cable Row", "3x10", "Pause with the handle at the ribs"),
        E("Dead Bug", "2x8/side", "Low back stays glued to the floor"),
      ]),
      makeDay("Wed", "Full Body B", [
        E("Romanian Deadlift", "3x8", "Push the hips back, soft knees"),
        E("Overhead Press", "3x8", "Squeeze the glutes, ribs down"),
        E("Lat Pulldown", "3x10", "Pull the elbows to the back pockets"),
        E("Walking Lunge", "2x10/leg", ""),
      ]),
      makeDay("Fri", "Full Body C", [
        E("Leg Press", "3x12", "Full range, no bouncing"),
        E("Incline Dumbbell Press", "3x10", ""),
        E("Face Pull", "3x15", "Pull to the forehead, thumbs back"),
        E("Farmer's Carry", "3x30m", "Tall posture, slow steps"),
      ]),
    ],
  },
  {
    id: "upper-lower",
    name: "Upper / Lower",
    blurb: "Four days, each area trained twice a week.",
    phase: "Hypertrophy",
    days: () => [
      makeDay("Mon", "Upper 1", [
        E("Barbell Bench Press", "4x6", "2 sec down"),
        E("Barbell Row", "4x8", ""),
        E("Lateral Raise", "3x15", "Lead with the elbows"),
        E("Hammer Curl", "3x12", ""),
      ]),
      makeDay("Tue", "Lower 1", [
        E("Back Squat", "4x6", "Brace before every rep"),
        E("Romanian Deadlift", "3x8", ""),
        E("Standing Calf Raise", "3x15", "Pause at the bottom"),
      ]),
      makeDay("Thu", "Upper 2", [
        E("Incline Dumbbell Press", "3x10", ""),
        E("Pull-up", "3xAMRAP", "Leave 1-2 reps in the tank"),
        E("Cable Triceps Pushdown", "3x12", ""),
      ]),
      makeDay("Fri", "Lower 2", [
        E("Hip Thrust", "3x10", "Chin tucked, ribs down"),
        E("Bulgarian Split Squat", "3x10/leg", ""),
        E("Copenhagen Plank", "2x20sec/side", ""),
      ]),
    ],
  },
  {
    id: "blank",
    name: "Blank week",
    blurb: "Empty Mon–Fri. Build it your way.",
    phase: "",
    days: () => ["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => makeDay(d)),
  },
];
