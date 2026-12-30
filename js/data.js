// Built-in exercises, categories and the four default sessions.
import { MORE, howTo } from "./library.js";

export const CATEGORIES = [
  "Push", "Pull", "Upper body", "Lower body", "Chest", "Upper back", "Lats", "Shoulders", "Biceps",
  "Triceps", "Quads", "Hamstrings", "Glutes", "Calves", "Core", "Full body", "Conditioning",
];

/*
  Exercise fields
    id      never changes, so records survive a rename
    type    w = uses weights, b = bodyweight reps, a = bodyweight that can be assisted, t = timed
    count   dumbbells or kettlebells held at once. Weight is always logged per dumbbell,
            and totals multiply by this.
    needs   ids from EQUIPMENT. All are needed. Leave out for bodyweight.
    side    true = left and right are logged separately
    load    true = timed while holding weights, so both are logged
*/
const ex = (id, name, cats, type, target, extra = {}) =>
  ({ id, name, cats: cats.split(","), type, target, count: 1, side: false, needs: [], ...extra });
const using = (...needs) => ({ needs });

const BAR = "Log the whole weight, including the bar.";

const FIRST = [
  ex("flat-db-bench", "Flat dumbbell bench press", "Push,Upper body,Chest,Triceps,Shoulders", "w", "8–12", { count: 2, ...using("dumbbells", "flat-bench") }),
  ex("incline-db-press", "Incline dumbbell press", "Push,Upper body,Chest,Shoulders,Triceps", "w", "8–12", { count: 2, ...using("dumbbells", "adjustable-bench") }),
  ex("push-ups", "Push-ups", "Push,Upper body,Chest,Triceps,Core", "b", "10"),
  ex("floor-db-shoulder-press", "Floor dumbbell shoulder press", "Push,Upper body,Shoulders,Triceps,Core", "w", "8–12", { count: 2, ...using("dumbbells") }),
  ex("lateral-raises", "Lateral raises", "Push,Upper body,Shoulders", "w", "12–15", { count: 2, ...using("dumbbells") }),
  ex("triceps-extensions", "Triceps extensions", "Push,Upper body,Triceps", "w", "10–12", using("dumbbells")),
  ex("triceps-kickbacks", "Triceps kickbacks", "Push,Upper body,Triceps", "w", "12–15", { count: 2, ...using("dumbbells") }),
  ex("one-arm-db-row", "One-arm dumbbell row", "Pull,Upper body,Upper back,Lats,Biceps", "w", "10–12", { side: true, ...using("dumbbells") }),
  ex("chest-supported-row", "Chest-supported dumbbell row", "Pull,Upper body,Upper back,Lats,Biceps", "w", "10–12", { count: 2, ...using("dumbbells", "adjustable-bench") }),
  ex("pull-ups-assisted", "Pull-ups or assisted pull-ups", "Pull,Upper body,Lats,Upper back,Biceps", "a", "5–10", using("pull-up-bar")),
  ex("pull-ups-chin-ups", "Pull-ups or chin-ups", "Pull,Upper body,Lats,Upper back,Biceps", "a", "5–10", using("pull-up-bar")),
  ex("rear-delt-fly", "Rear delt fly", "Pull,Upper body,Upper back,Shoulders", "w", "10", { count: 2, ...using("dumbbells") }),
  ex("biceps-curls", "Biceps curls", "Pull,Upper body,Biceps", "w", "10–12", { count: 2, ...using("dumbbells") }),
  ex("hammer-curls", "Hammer curls", "Pull,Upper body,Biceps", "w", "10–12", { count: 2, ...using("dumbbells") }),
  ex("goblet-squat", "Goblet squat", "Lower body,Quads,Glutes,Core", "w", "10–12", using("dumbbells")),
  ex("db-split-squat", "Dumbbell split squat", "Lower body,Quads,Glutes", "w", "8–10", { count: 2, side: true, ...using("dumbbells") }),
  ex("reverse-lunges", "Reverse lunges", "Lower body,Quads,Glutes", "w", "10", { count: 2, side: true, ...using("dumbbells") }),
  ex("kb-sumo-squat", "Kettlebell sumo squat", "Lower body,Quads,Glutes", "w", "10–12", using("kettlebells")),
  ex("db-rdl", "Dumbbell Romanian deadlift", "Pull,Lower body,Hamstrings,Glutes", "w", "10–12", { count: 2, ...using("dumbbells") }),
  ex("db-glute-bridge", "Dumbbell glute bridge", "Lower body,Glutes,Hamstrings", "w", "12–15", using("dumbbells")),
  ex("calf-raises", "Calf raises", "Lower body,Calves", "w", "15–20", { count: 2, ...using("dumbbells") }),
  ex("kb-swings", "Kettlebell swings (optional: hinge technique first)", "Full body,Glutes,Hamstrings,Conditioning", "w", "15", using("kettlebells")),
  ex("db-thruster", "Dumbbell thruster", "Push,Full body,Quads,Shoulders,Conditioning", "w", "10", { count: 2, ...using("dumbbells") }),
  ex("mountain-climbers", "Mountain climbers", "Core,Full body,Conditioning", "t", "30"),
  ex("dead-bug", "Dead bug", "Core", "b", "10", { side: true }),
  ex("plank", "Plank", "Core", "t", "30–45"),
  ex("side-plank", "Side plank", "Core", "t", "30", { side: true }),

  // No equipment
  ex("bw-squat", "Bodyweight squat", "Lower body,Quads,Glutes", "b", "10–15"),
  ex("bw-reverse-lunge", "Bodyweight reverse lunge", "Lower body,Quads,Glutes", "b", "8–12", { side: true }),
  ex("incline-push-up", "Incline push-up", "Push,Upper body,Chest,Triceps,Core", "b", "6–12"),
  ex("glute-bridge", "Glute bridge", "Lower body,Glutes,Hamstrings", "b", "12–15"),
  ex("bird-dog", "Bird dog", "Core,Glutes", "b", "8–10", { side: true }),
  ex("bw-calf-raise", "Standing calf raise", "Lower body,Calves", "b", "15–20"),

  // For other equipment
  ex("bb-back-squat", "Barbell back squat", "Lower body,Quads,Glutes,Core", "w", "6–10", { ...using("barbell", "squat-rack"), tip: BAR }),
  ex("bb-bench-press", "Barbell bench press", "Push,Upper body,Chest,Triceps,Shoulders", "w", "6–10", { ...using("barbell", "flat-bench", "squat-rack"), tip: BAR }),
  ex("bb-deadlift", "Barbell deadlift", "Pull,Lower body,Hamstrings,Glutes,Upper back", "w", "5–8", { ...using("barbell"), tip: BAR }),
  ex("bb-overhead-press", "Barbell overhead press", "Push,Upper body,Shoulders,Triceps", "w", "6–10", { ...using("barbell"), tip: BAR }),
  ex("bb-row", "Barbell bent-over row", "Pull,Upper body,Upper back,Lats,Biceps", "w", "8–12", { ...using("barbell"), tip: BAR }),
  ex("lat-pulldown", "Lat pulldown", "Pull,Upper body,Lats,Upper back,Biceps", "w", "10–12", using("cable-machine")),
  ex("cable-row", "Seated cable row", "Pull,Upper body,Upper back,Lats,Biceps", "w", "10–12", using("cable-machine")),
  ex("triceps-pushdown", "Triceps pushdown", "Push,Upper body,Triceps", "w", "10–12", using("cable-machine")),
  ex("face-pull", "Face pull", "Pull,Upper body,Upper back,Shoulders", "w", "12–15", using("cable-machine")),
  ex("band-row", "Band row", "Pull,Upper body,Upper back,Lats", "b", "12–15", using("bands")),
  ex("band-pull-apart", "Band pull-apart", "Pull,Upper body,Upper back,Shoulders", "b", "15–20", using("bands")),
  ex("dips", "Dips", "Push,Upper body,Chest,Triceps", "a", "6–10", using("dip-bars")),
  ex("leg-press", "Leg press", "Lower body,Quads,Glutes", "w", "10–12", using("leg-press")),
  ex("leg-curl", "Leg curl", "Lower body,Hamstrings", "w", "10–12", using("leg-curl")),
  ex("bench-step-up", "Dumbbell step-up", "Lower body,Quads,Glutes", "w", "10", { count: 2, side: true, ...using("dumbbells", "step-box") }),
  ex("ab-wheel", "Ab wheel rollout", "Core", "b", "8–12", using("ab-wheel")),
];
export const EXERCISES = [...FIRST, ...MORE].map(e => ({ ...e, how: howTo(e.id) }));

/** covers: owning this also counts as owning those. */
export const EQUIPMENT = [
  { id: "dumbbells", name: "Dumbbells" }, { id: "kettlebells", name: "Kettlebells" }, { id: "pull-up-bar", name: "Pull-up bar" },
  { id: "flat-bench", name: "Flat bench" }, { id: "adjustable-bench", name: "Adjustable bench", covers: ["flat-bench"] },
  { id: "barbell", name: "Barbell" }, { id: "squat-rack", name: "Squat rack" }, { id: "bands", name: "Resistance bands" },
  { id: "dip-bars", name: "Dip bars" }, { id: "step-box", name: "Step or box" }, { id: "ab-wheel", name: "Ab wheel" },
  { id: "cable-machine", name: "Cable machine" }, { id: "leg-press", name: "Leg press" }, { id: "leg-curl", name: "Leg curl machine" },
];

const circuit = (id, name, list) =>
  ({ id, name, builtIn: true, mode: "circuit", count: 2, rest: 20, roundRest: 90, ex: list.split(" ").map(id => ({ id, target: "" })) });

export const SESSIONS = [
  circuit("upper-a", "Upper A", "flat-db-bench one-arm-db-row floor-db-shoulder-press pull-ups-assisted biceps-curls triceps-extensions"),
  circuit("lower-a", "Lower A", "goblet-squat db-rdl reverse-lunges db-glute-bridge calf-raises dead-bug"),
  circuit("upper-b", "Upper B", "incline-db-press pull-ups-chin-ups lateral-raises chest-supported-row hammer-curls triceps-kickbacks"),
  circuit("lower-b", "Lower B", "db-split-squat kb-sumo-squat db-rdl kb-swings calf-raises plank"),
];
