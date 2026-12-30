// Kettlebell and dumbbell exercises, and how to do every built-in one. Never change an id: records point to them.
// [id, name, categories, target, how many held, options]. Options: s = left and right logged separately,
// b = bodyweight reps, c = timed while holding weights, e = count reps for each side, p = takes practice, f = bench needed.
const KB = `
kb-alternating-curl|Kettlebell alternating curl|Pull,Upper body,Biceps|10–12|2|e
kb-push-up|Push-up on kettlebells|Push,Upper body,Chest,Triceps,Core|8–12|1|b
kb-triceps-dip|Triceps dip on kettlebells|Push,Upper body,Triceps|8–12|1|b
kb-triceps-extension|Kettlebell triceps extension|Push,Upper body,Triceps|10–12|1|
kb-chest-press|Kettlebell chest press|Push,Upper body,Chest,Triceps|8–12|1|
kb-shoulder-press|Kettlebell shoulder press|Push,Upper body,Shoulders,Triceps|8–12|1|s
kb-side-raise|Kettlebell side raise|Push,Upper body,Shoulders|10–12|2|
kb-front-raise|Kettlebell front raise|Push,Upper body,Shoulders|10–12|1|s
kb-side-bend|Kettlebell side bend|Core|12–15|1|s
kb-pullover|Kettlebell pullover|Pull,Upper body,Lats,Chest,Core|10–12|1|
kb-russian-twist|Kettlebell Russian twist|Core|10–12|1|e
kb-straight-arm-sit|Kettlebell straight-arm sit-up|Core,Shoulders|6–10|1|s
kb-side-swing|Kettlebell side swing|Core,Shoulders,Conditioning|10–12|1|s
kb-around-body|Kettlebell around the body|Core,Conditioning|10–12|1|s
kb-half-get-up|Half Turkish get-up|Core,Shoulders,Full body|3–5|1|sp
kb-bent-over-row|Kettlebell bent-over row|Pull,Upper body,Upper back,Lats,Biceps|8–12|2|
kb-renegade-row|Kettlebell renegade row|Pull,Upper body,Upper back,Lats,Core|6–10|2|e
kb-single-arm-row|Kettlebell single-arm row|Pull,Upper body,Upper back,Lats,Biceps|10–12|1|s
kb-bob-and-weave|Kettlebell bob and weave|Lower body,Quads,Glutes,Conditioning|8–10|1|e
kb-goblet-squat|Kettlebell goblet squat|Lower body,Quads,Glutes,Core|10–12|1|
kb-deadlift|Kettlebell deadlift|Pull,Lower body,Hamstrings,Glutes|10–12|1|
kb-single-leg-deadlift|Kettlebell single-leg deadlift|Pull,Lower body,Hamstrings,Glutes,Core|8–10|1|s
kb-lunge|Kettlebell lunge|Lower body,Quads,Glutes|8–10|1|s
kb-side-lunge|Kettlebell side lunge|Lower body,Quads,Glutes|8–10|1|s
kb-get-up|Turkish get-up|Full body,Core,Shoulders,Glutes|1–3|1|sp
kb-single-arm-swing|Kettlebell single-arm swing|Full body,Glutes,Hamstrings,Conditioning|10–15|1|sp
kb-thruster|Kettlebell thruster|Push,Full body,Quads,Shoulders,Conditioning|8–10|1|s
kb-windmill|Kettlebell windmill|Full body,Core,Shoulders,Hamstrings|5–8|1|sp
kb-wood-chop|Kettlebell wood chop|Full body,Core,Shoulders|10–12|1|s
kb-lunge-press|Kettlebell lunge press|Push,Full body,Quads,Glutes,Shoulders|6–10|1|s
kb-overhead-squat|Kettlebell overhead squat|Full body,Quads,Glutes,Shoulders,Core|5–8|1|sp
kb-farmers-walk|Kettlebell farmer’s walk|Full body,Core,Conditioning|30–45|2|c
kb-snatch|Kettlebell snatch|Full body,Shoulders,Glutes,Hamstrings,Conditioning|6–10|1|sp
kb-clean|Kettlebell clean|Full body,Glutes,Hamstrings,Conditioning|6–10|1|sp`;
const DB = `
db-alternating-curl|Dumbbell alternating curl|Pull,Upper body,Biceps|10–12|2|e
db-concentration-curl|Dumbbell concentration curl|Pull,Upper body,Biceps|10–12|1|s
db-push-up|Push-up on dumbbells|Push,Upper body,Chest,Triceps,Core|8–12|1|b
db-skull-crusher|Dumbbell skull crusher|Push,Upper body,Triceps|10–12|2|
db-floor-press|Dumbbell floor press|Push,Upper body,Chest,Triceps|8–12|2|
db-fly|Dumbbell chest fly|Push,Upper body,Chest|10–12|2|f
db-standing-press|Standing dumbbell shoulder press|Push,Upper body,Shoulders,Triceps,Core|8–12|2|
db-arnold-press|Dumbbell Arnold press|Push,Upper body,Shoulders,Triceps|8–12|2|
db-front-raise|Dumbbell front raise|Push,Upper body,Shoulders|10–12|2|
db-shrug|Dumbbell shrug|Pull,Upper body,Upper back|12–15|2|
db-pullover|Dumbbell pullover|Pull,Upper body,Lats,Chest|10–12|1|
db-side-bend|Dumbbell side bend|Core|12–15|1|s
db-russian-twist|Dumbbell Russian twist|Core|10–12|1|e
db-sit-up|Dumbbell sit-up|Core|10–12|1|
db-wood-chop|Dumbbell wood chop|Full body,Core,Shoulders|10–12|1|s
db-bent-over-row|Dumbbell bent-over row|Pull,Upper body,Upper back,Lats,Biceps|8–12|2|
db-renegade-row|Dumbbell renegade row|Pull,Upper body,Upper back,Lats,Core|6–10|2|e
db-squat|Dumbbell squat|Lower body,Quads,Glutes|8–12|2|
db-sumo-squat|Dumbbell sumo squat|Lower body,Quads,Glutes|10–12|1|
db-deadlift|Dumbbell deadlift|Pull,Lower body,Hamstrings,Glutes|8–12|2|
db-single-leg-deadlift|Dumbbell single-leg deadlift|Pull,Lower body,Hamstrings,Glutes,Core|8–10|2|s
db-lunge|Dumbbell forward lunge|Lower body,Quads,Glutes|8–10|2|s
db-side-lunge|Dumbbell side lunge|Lower body,Quads,Glutes|8–10|1|s
db-bulgarian-split-squat|Dumbbell Bulgarian split squat|Lower body,Quads,Glutes|8–10|2|sf
db-swing|Dumbbell swing|Full body,Glutes,Hamstrings,Conditioning|12–15|1|p
db-clean-press|Dumbbell clean and press|Push,Full body,Shoulders,Glutes,Conditioning|6–10|2|p
db-snatch|Dumbbell snatch|Full body,Shoulders,Glutes,Hamstrings,Conditioning|6–8|1|sp
db-lunge-press|Dumbbell lunge press|Push,Full body,Quads,Glutes,Shoulders|6–10|2|s
db-get-up|Dumbbell Turkish get-up|Full body,Core,Shoulders,Glutes|1–3|1|sp
db-farmers-walk|Dumbbell farmer’s walk|Full body,Core,Conditioning|30–45|2|c`;

const PRACTICE = "Takes practice. Learn it with a light weight, or with a coach, before going heavier.";
const EACH = "Count the reps for each side, not the total.";
const STEADY = { kb: "Use wide, flat-based kettlebells that won’t tip, on a floor that isn’t slippery.", db: "Use hexagonal dumbbells, or ones that can’t roll." };
const read = (text, kit, start) => text.trim().split("\n").map(line => {
  const [id, name, cats, target, count, o] = line.split("|"), has = c => o.includes(c);
  return {
    id, name, cats: cats.split(","), type: has("b") ? "b" : has("c") ? "t" : "w", target, count: +count, side: has("s"), needs: [kit, ...(has("f") ? ["flat-bench"] : [])],
    ...(has("c") ? { load: true } : {}), tip: has("p") ? PRACTICE : has("e") ? EACH : has("b") ? STEADY[start] : "",
  };
});
export const MORE = [...read(KB, "kettlebells", "kb"), ...read(DB, "dumbbells", "db")];

/** Written for this app. Shared by the kettlebell and dumbbell version where the movement is the same. */
const STEPS = {
  "alternating-curl": "Stand tall with a weight in each hand. Curl one up to your shoulder with your elbow still, lower it slowly, then do the other side.",
  "push-up": "Hold the handles with your hands under your shoulders and your body straight. Lower your chest between them, then press back up.",
  "wood-chop": "Start with the weight in both hands outside one knee. Turn and lift it across your body to above the opposite shoulder with your arms long, then return under control.",
  "side-bend": "Hold the weight at one side with your feet hip width apart. Bend straight down towards it, then pull yourself upright with the other side. Don’t lean forwards.",
  "russian-twist": "Sit with your knees bent and lean back until your stomach tightens. Turn your chest to take the weight from one hip to the other.",
  "bent-over-row": "Hinge forwards with a flat back and the weights hanging. Pull both towards your hips, squeeze your shoulder blades together, then lower.",
  "renegade-row": "Take a push-up position with your hands on two weights and your feet wide. Row one to your ribs without letting your hips turn, set it down, then swap.",
  "front-raise": "Stand tall with the weight in front of your thigh. Lift it to shoulder height with your arm nearly straight, then lower slowly.",
  "side-lunge": "Hold the weight at your chest. Step wide to one side and sit into that hip with the other leg straight, then push back to the start.",
  "lunge-press": "Hold the weight at your shoulder. Step into a lunge as you press it overhead, then bring it down as you push back to standing.",
  "farmers-walk": "Stand tall with a weight in each hand. Walk with short, steady steps, shoulders back and no leaning. Log the seconds you walk.",
  "get-up": "Lie on your back with the weight pressed up over one shoulder and that knee bent. Roll on to your elbow, then your hand, lift your hips, sweep your leg back to kneel, and stand. Reverse each step to come down. Watch the weight throughout.",
  "snatch": "Hinge with the weight between your feet. Drive your hips and pull it close to your body in one movement until it is locked out overhead. Lower it under control.",
  "single-leg-deadlift": "Stand on one leg with a slight bend in the knee. Hinge forwards with a flat back as your other leg goes back, then stand by driving your hip forwards.",
};
const OWN = {
  "kb-triceps-dip": "Sit with a hand on each kettlebell behind you and your legs out in front. Bend your elbows to lower your hips, then press up until your arms are straight.",
  "kb-triceps-extension": "Hold the kettlebell overhead in both hands. Keep your elbows pointing up as you lower it behind your head, then straighten your arms.",
  "kb-chest-press": "Lie on your back with your knees bent and the kettlebell held at your chest in both hands. Press it up until your arms are straight, then lower.",
  "kb-shoulder-press": "Hold the kettlebell at one shoulder with your wrist straight. Brace, press it overhead until your arm is straight, then lower.",
  "kb-side-raise": "Stand with a kettlebell at each side. Lift both out to shoulder height with your elbows slightly bent, then lower slowly. Start light.",
  "kb-pullover": "Lie on your back with the kettlebell held above your head. Bring it over your chest with long arms as you curl your shoulders and knees up, then lower slowly.",
  "kb-straight-arm-sit": "Lie on your back with the kettlebell pressed up in one hand. Sit up keeping that arm vertical, then lower back down slowly.",
  "kb-side-swing": "Hinge with the kettlebell in one hand outside the opposite knee. Drive up and let it swing across your body to shoulder height, then guide it back.",
  "kb-around-body": "Stand tall and pass the kettlebell around your waist from hand to hand without moving your hips. Log one direction as left and the other as right.",
  "kb-half-get-up": "Lie on your back with the kettlebell pressed up over one shoulder and that knee bent. Roll on to your elbow, then your hand, and lift your hips. Reverse to come down.",
  "kb-single-arm-row": "Hinge forwards with one foot ahead and the kettlebell hanging. Pull it to your hip with your back flat, then lower.",
  "kb-bob-and-weave": "Hold the kettlebell at your chest. Step wide and sit into a squat, stay low as you shift across to the other leg, then stand. Alternate directions.",
  "kb-goblet-squat": "Hold the kettlebell by its sides at your chest. Sit down between your hips with your heels flat and chest up, then stand.",
  "kb-deadlift": "Stand with the kettlebell between your feet. Hinge at your hips with a flat back, hold the handle, and stand by pushing the floor away.",
  "kb-lunge": "Hold the kettlebell at one shoulder. Step forwards and lower until both knees are bent, then push back to the start. Log the front leg.",
  "kb-single-arm-swing": "Hold the kettlebell in one hand and hike it back between your legs. Snap your hips forwards so it floats to chest height. Your arm guides, it doesn’t lift.",
  "kb-thruster": "Hold the kettlebell at one shoulder. Squat, then drive up and use that push to press it overhead in one movement.",
  "kb-windmill": "Press the kettlebell overhead and turn your feet slightly away from it. Push your hip out and slide your other hand down your leg, watching the weight, then stand.",
  "kb-overhead-squat": "Press the kettlebell overhead with your arm straight. Squat as low as you can keep it steady and your chest up, then stand.",
  "kb-clean": "Hinge with the kettlebell between your feet. Drive your hips and keep it close as it rolls round to rest at your shoulder. It should land softly on your forearm.",
  "db-concentration-curl": "Sit with your elbow against the inside of your thigh. Curl the dumbbell to your shoulder, pause, then lower slowly.",
  "db-skull-crusher": "Lie on your back with the dumbbells held over your chest. Bend only your elbows to lower them beside your head, then straighten.",
  "db-floor-press": "Lie on the floor with your knees bent. Press the dumbbells up from your chest, then lower until your upper arms touch the floor.",
  "db-fly": "Lie on the bench with the dumbbells over your chest and your elbows slightly bent. Open your arms wide until you feel a stretch, then bring them together.",
  "db-standing-press": "Stand with the dumbbells at your shoulders and your stomach braced. Press overhead without leaning back, then lower.",
  "db-arnold-press": "Start with the dumbbells in front of your shoulders, palms facing you. Turn your palms forwards as you press overhead, then reverse.",
  "db-shrug": "Stand with a dumbbell at each side. Lift your shoulders straight up towards your ears, pause, then lower. Don’t roll them.",
  "db-pullover": "Lie on your back with one dumbbell held over your chest in both hands. Lower it behind your head with long arms, then pull it back over your chest.",
  "db-sit-up": "Lie with your knees bent and the dumbbell held at your chest. Sit up by curling your ribs towards your hips, then lower slowly.",
  "db-squat": "Stand with a dumbbell at each side. Sit down between your hips with your heels flat and chest up, then stand.",
  "db-sumo-squat": "Stand wide with your toes turned out and one dumbbell hanging in both hands. Squat with your knees over your toes, then stand.",
  "db-deadlift": "Stand with a dumbbell at each side. Hinge at your hips and bend your knees with a flat back until they reach mid-shin, then stand.",
  "db-lunge": "Hold a dumbbell at each side. Step forwards and lower until both knees are bent, then push back to the start. Log the front leg.",
  "db-bulgarian-split-squat": "Rest one foot on the bench behind you. Lower until your front thigh is about level, then push up through your front heel. Log the front leg.",
  "db-swing": "Hold one dumbbell in both hands and hike it back between your legs. Snap your hips forwards so it floats to chest height.",
  "db-clean-press": "Hinge with the dumbbells at your shins. Drive up and bring them to your shoulders, then press overhead. Lower in two stages.",
  // The first set of exercises
  "flat-db-bench": "Lie on the bench with your feet flat. Press the dumbbells up over your chest, then lower them level with it.",
  "incline-db-press": "Set the bench to about 30 degrees. Press the dumbbells up from your upper chest, then lower slowly.",
  "push-ups": "Place your hands just wider than your shoulders with your body straight. Lower your chest to just above the floor, then press up.",
  "floor-db-shoulder-press": "Sit on the floor with your legs out and your back tall. Press the dumbbells overhead without leaning back, then lower to your shoulders.",
  "lateral-raises": "Stand with a dumbbell at each side. Lift both out to shoulder height with your elbows slightly bent, then lower slowly.",
  "triceps-extensions": "Hold one dumbbell overhead in both hands. Keep your elbows pointing up as you lower it behind your head, then straighten your arms.",
  "triceps-kickbacks": "Hinge forwards with your upper arms by your sides. Straighten your elbows to send the dumbbells back, then bend them again.",
  "one-arm-db-row": "Support yourself with one hand on a bench or your thigh. Pull the dumbbell to your hip with your back flat, then lower.",
  "chest-supported-row": "Lie face down on an inclined bench with the dumbbells hanging. Pull them towards your hips, squeeze, then lower.",
  "pull-ups-assisted": "Hang with your palms facing away. Pull until your chin passes the bar, then lower all the way. Use a band or a foot support for help.",
  "pull-ups-chin-ups": "Hang with palms facing away, or towards you for chin-ups. Pull until your chin passes the bar, then lower all the way.",
  "rear-delt-fly": "Hinge forwards with a flat back and the dumbbells hanging. Open your arms out to the sides, then lower slowly.",
  "biceps-curls": "Stand tall with palms forwards. Curl both dumbbells to your shoulders with your elbows still, then lower slowly.",
  "hammer-curls": "Stand tall with palms facing each other. Curl both dumbbells to your shoulders without turning your wrists, then lower.",
  "goblet-squat": "Hold one dumbbell upright at your chest. Sit down between your hips with your heels flat and chest up, then stand.",
  "db-split-squat": "Stand with one foot well ahead of the other. Lower straight down until both knees are bent, then push up. Log the front leg.",
  "reverse-lunges": "Hold a dumbbell at each side. Step back and lower until both knees are bent, then drive up through the front foot. Log the front leg.",
  "kb-sumo-squat": "Stand wide with your toes turned out and the kettlebell hanging in both hands. Squat with your knees over your toes, then stand.",
  "db-rdl": "Hold the dumbbells in front of your thighs with a slight bend in your knees. Push your hips back with a flat back until your hamstrings stretch, then stand.",
  "db-glute-bridge": "Lie with your knees bent and the dumbbell across your hips. Lift your hips until your body is straight from shoulders to knees, squeeze, then lower.",
  "calf-raises": "Stand with a dumbbell at each side. Rise on to your toes, pause at the top, then lower your heels slowly.",
  "kb-swings": "Double-arm swing. Hold the kettlebell in both hands and hike it back between your legs. Snap your hips forwards so it floats to chest height. It is a hinge, not a squat.",
  "db-thruster": "Hold the dumbbells at your shoulders. Squat, then drive up and use that push to press them overhead in one movement.",
  "mountain-climbers": "Take a push-up position. Drive one knee towards your chest, then switch legs quickly without lifting your hips.",
  "dead-bug": "Lie with your arms up and your knees over your hips. Lower the opposite arm and leg while keeping your lower back on the floor, then swap.",
  "plank": "Rest on your forearms and toes with your body in a straight line. Squeeze your stomach and glutes, and keep breathing.",
  "side-plank": "Rest on one forearm with your feet stacked. Lift your hips until your body is straight, and hold.",
  "bw-squat": "Stand with your feet shoulder width apart and your arms out in front. Sit down between your hips with your heels flat and chest up, then stand.",
  "bw-reverse-lunge": "Stand tall. Step back and lower until both knees are bent, then drive up through the front foot. Hold a wall if you need to. Log the front leg.",
  "incline-push-up": "Put your hands on something solid that can’t slide, such as a worktop, with your body straight. Lower your chest to the edge, then press up. The lower the surface, the harder it is.",
  "glute-bridge": "Lie on your back with your knees bent and feet flat. Lift your hips until your body is straight from shoulders to knees, squeeze, then lower.",
  "bird-dog": "Kneel on your hands and knees with your back flat. Reach one arm forwards and the opposite leg back, pause without tipping, then return. Log the reaching arm.",
  "bw-calf-raise": "Stand tall with a hand on a wall for balance. Rise on to your toes, pause at the top, then lower your heels slowly.",
  "bb-back-squat": "Rest the bar across your upper back. Sit down between your hips with your heels flat and chest up, then stand. Set the safety bars first.",
  "bb-bench-press": "Lie with your eyes under the bar and your feet flat. Lower it to mid-chest, then press up. Use safety bars or a spotter.",
  "bb-deadlift": "Stand with the bar over mid-foot. Grip it, flatten your back, and stand by pushing the floor away with the bar close to your legs.",
  "bb-overhead-press": "Hold the bar at your shoulders with your stomach braced. Press it overhead, moving your head back slightly to let it pass, then lower.",
  "bb-row": "Hinge forwards with a flat back and the bar hanging. Pull it to your lower ribs, then lower.",
  "lat-pulldown": "Sit with your thighs held down. Pull the bar to your upper chest by driving your elbows down, then let it rise slowly.",
  "cable-row": "Sit tall with your knees slightly bent. Pull the handle to your stomach, squeeze your shoulder blades, then let it out slowly.",
  "triceps-pushdown": "Stand with your elbows by your sides. Push the handle down until your arms are straight, then let it rise slowly.",
  "face-pull": "Set the cable at face height. Pull the rope towards your forehead with your elbows high, then return slowly.",
  "band-row": "Loop the band round something solid at waist height. Pull the ends to your ribs, squeeze, then return slowly.",
  "band-pull-apart": "Hold the band at shoulder height with straight arms. Pull it apart until it touches your chest, then return slowly.",
  "dips": "Support yourself on straight arms. Lower until your elbows are bent to about 90 degrees, then press up.",
  "leg-press": "Place your feet shoulder width apart on the plate. Lower until your knees are bent to about 90 degrees, then push without locking them.",
  "leg-curl": "Line up your knees with the machine’s pivot. Curl your heels towards you, pause, then return slowly.",
  "bench-step-up": "Hold a dumbbell at each side. Step on to the box, stand tall through that leg, then step down slowly. Log the leg that steps up.",
  "ab-wheel": "Kneel holding the wheel under your shoulders. Roll forwards only as far as you can keep your lower back from sagging, then pull back.",
};
export const howTo = id => OWN[id] ?? STEPS[id.replace(/^(kb|db)-/, "")] ?? "";
