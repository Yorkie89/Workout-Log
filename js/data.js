// Built-in exercises, categories and the four default sessions.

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
    side    true = left and right are logged separately
*/
const ex = (id, name, cats, type, target, extra = {}) =>
  ({ id, name, cats: cats.split(","), type, target, count: 1, side: false, ...extra });
const pair = { count: 2 };

export const EXERCISES = [
  ex("flat-db-bench", "Flat dumbbell bench press", "Push,Upper body,Chest,Triceps,Shoulders", "w", "8–12", pair),
  ex("incline-db-press", "Incline dumbbell press", "Push,Upper body,Chest,Shoulders,Triceps", "w", "8–12", pair),
  ex("push-ups", "Push-ups", "Push,Upper body,Chest,Triceps,Core", "b", "10"),
  ex("floor-db-shoulder-press", "Floor dumbbell shoulder press", "Push,Upper body,Shoulders,Triceps,Core", "w", "8–12", pair),
  ex("lateral-raises", "Lateral raises", "Push,Upper body,Shoulders", "w", "12–15", pair),
  ex("triceps-extensions", "Triceps extensions", "Push,Upper body,Triceps", "w", "10–12"),
  ex("triceps-kickbacks", "Triceps kickbacks", "Push,Upper body,Triceps", "w", "12–15", pair),
  ex("one-arm-db-row", "One-arm dumbbell row", "Pull,Upper body,Upper back,Lats,Biceps", "w", "10–12", { side: true }),
  ex("chest-supported-row", "Chest-supported dumbbell row", "Pull,Upper body,Upper back,Lats,Biceps", "w", "10–12", pair),
  ex("pull-ups-assisted", "Pull-ups or assisted pull-ups", "Pull,Upper body,Lats,Upper back,Biceps", "a", "5–10"),
  ex("pull-ups-chin-ups", "Pull-ups or chin-ups", "Pull,Upper body,Lats,Upper back,Biceps", "a", "5–10"),
  ex("rear-delt-fly", "Rear delt fly", "Pull,Upper body,Upper back,Shoulders", "w", "10", pair),
  ex("biceps-curls", "Biceps curls", "Pull,Upper body,Biceps", "w", "10–12", pair),
  ex("hammer-curls", "Hammer curls", "Pull,Upper body,Biceps", "w", "10–12", pair),
  ex("goblet-squat", "Goblet squat", "Lower body,Quads,Glutes,Core", "w", "10–12"),
  ex("db-split-squat", "Dumbbell split squat", "Lower body,Quads,Glutes", "w", "8–10", { count: 2, side: true }),
  ex("reverse-lunges", "Reverse lunges", "Lower body,Quads,Glutes", "w", "10", { count: 2, side: true }),
  ex("kb-sumo-squat", "Kettlebell sumo squat", "Lower body,Quads,Glutes", "w", "10–12"),
  ex("db-rdl", "Dumbbell Romanian deadlift", "Pull,Lower body,Hamstrings,Glutes", "w", "10–12", pair),
  ex("db-glute-bridge", "Dumbbell glute bridge", "Lower body,Glutes,Hamstrings", "w", "12–15"),
  ex("calf-raises", "Calf raises", "Lower body,Calves", "w", "15–20", pair),
  ex("kb-swings", "Kettlebell swings (optional: hinge technique first)", "Full body,Glutes,Hamstrings,Conditioning", "w", "15"),
  ex("db-thruster", "Dumbbell thruster", "Push,Full body,Quads,Shoulders,Conditioning", "w", "10", pair),
  ex("mountain-climbers", "Mountain climbers", "Core,Full body,Conditioning", "t", "30"),
  ex("dead-bug", "Dead bug", "Core", "b", "10", { side: true }),
  ex("plank", "Plank", "Core", "t", "30–45"),
  ex("side-plank", "Side plank", "Core", "t", "30", { side: true }),
];

const circuit = (id, name, list) =>
  ({ id, name, builtIn: true, mode: "circuit", count: 2, rest: 20, roundRest: 90, ex: list.split(" ") });

export const SESSIONS = [
  circuit("upper-a", "Upper A", "flat-db-bench one-arm-db-row floor-db-shoulder-press pull-ups-assisted biceps-curls triceps-extensions"),
  circuit("lower-a", "Lower A", "goblet-squat db-rdl reverse-lunges db-glute-bridge calf-raises dead-bug"),
  circuit("upper-b", "Upper B", "incline-db-press pull-ups-chin-ups lateral-raises chest-supported-row hammer-curls triceps-kickbacks"),
  circuit("lower-b", "Lower B", "db-split-squat kb-sumo-squat db-rdl kb-swings calf-raises plank"),
];
