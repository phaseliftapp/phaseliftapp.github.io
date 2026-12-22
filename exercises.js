// Built-in exercise library. Add your own in the app under Settings > Exercises.
// Fields: id, name, body part:sub-muscle (the one it works most), equipment, search aliases.

const EQUIP_INC = {
  barbell: 2.5,   // smallest jump: 1.25 kg plate each side
  dumbbell: 2,    // weight is per dumbbell (per hand)
  machine: 5,     // typical pin-stack jump
  cable: 2.5,
  smith: 2.5,
  bodyweight: 2.5, // weight = added weight (belt / vest), 0 if none
  kettlebell: 4,
};

const LIBRARY = [
  // chest
  ['barbell-bench-press', 'Barbell Bench Press', 'chest:mid chest', 'barbell', 'flat bench bb'],
  ['incline-barbell-press', 'Incline Barbell Press', 'chest:upper chest', 'barbell', 'incline bench bb'],
  ['decline-bench-press', 'Decline Bench Press', 'chest:lower chest', 'barbell', ''],
  ['dumbbell-bench-press', 'Dumbbell Bench Press', 'chest:mid chest', 'dumbbell', 'flat db'],
  ['incline-dumbbell-press', 'Incline Dumbbell Press', 'chest:upper chest', 'dumbbell', 'incline db upper chest'],
  ['dumbbell-fly', 'Dumbbell Fly', 'chest:mid chest', 'dumbbell', 'flye db'],
  ['cable-fly', 'Cable Fly', 'chest:mid chest', 'cable', 'crossover flye'],
  ['pec-deck', 'Pec Deck', 'chest:mid chest', 'machine', 'butterfly machine fly'],
  ['machine-chest-press', 'Machine Chest Press', 'chest:mid chest', 'machine', 'hammer strength'],
  ['smith-incline-press', 'Smith Machine Incline Press', 'chest:upper chest', 'smith', ''],
  ['chest-dip', 'Chest Dip', 'chest:lower chest', 'bodyweight', 'dips parallel bars'],
  ['push-up', 'Push-up', 'chest:mid chest', 'bodyweight', 'pushup press up'],

  // biceps
  ['barbell-curl', 'Barbell Curl', 'biceps:short head', 'barbell', 'bb curl'],
  ['ez-bar-curl', 'EZ-Bar Curl', 'biceps:long head', 'barbell', 'ez curl'],
  ['dumbbell-curl', 'Dumbbell Curl', 'biceps:short head', 'dumbbell', 'db curl'],
  ['hammer-curl', 'Hammer Curl', 'biceps:brachialis', 'dumbbell', 'neutral grip brachialis'],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl', 'biceps:long head', 'dumbbell', ''],
  ['preacher-curl', 'Preacher Curl', 'biceps:short head', 'barbell', 'scott curl ez'],
  ['machine-preacher-curl', 'Machine Preacher Curl', 'biceps:short head', 'machine', ''],
  ['cable-curl', 'Cable Curl', 'biceps:short head', 'cable', 'rope'],
  ['concentration-curl', 'Concentration Curl', 'biceps:short head', 'dumbbell', ''],
  ['spider-curl', 'Spider Curl', 'biceps:short head', 'dumbbell', ''],

  // back
  ['deadlift', 'Deadlift', 'back:lower back', 'barbell', 'conventional dl'],
  ['pull-up', 'Pull-up', 'back:lats', 'bodyweight', 'pullup chin'],
  ['chin-up', 'Chin-up', 'back:lats', 'bodyweight', 'chinup'],
  ['lat-pulldown', 'Lat Pulldown', 'back:lats', 'cable', 'pull down lats'],
  ['close-grip-pulldown', 'Close-Grip Pulldown', 'back:lats', 'cable', 'v bar lat'],
  ['barbell-row', 'Barbell Row', 'back:upper back', 'barbell', 'bent over row bb'],
  ['dumbbell-row', 'Dumbbell Row', 'back:lats', 'dumbbell', 'one arm single arm db row'],
  ['seated-cable-row', 'Seated Cable Row', 'back:upper back', 'cable', 'low row'],
  ['t-bar-row', 'T-Bar Row', 'back:upper back', 'barbell', 'landmine'],
  ['chest-supported-row', 'Chest-Supported Row', 'back:upper back', 'machine', 'seal row machine row'],
  ['straight-arm-pulldown', 'Straight-Arm Pulldown', 'back:lats', 'cable', 'pullover'],
  ['rack-pull', 'Rack Pull', 'back:lower back', 'barbell', ''],
  ['back-extension', 'Back Extension', 'back:lower back', 'bodyweight', 'hyperextension lower back'],

  // shoulders
  ['overhead-press', 'Overhead Press', 'shoulders:front delts', 'barbell', 'ohp military press standing'],
  ['seated-dumbbell-press', 'Seated Dumbbell Shoulder Press', 'shoulders:front delts', 'dumbbell', 'db ohp'],
  ['arnold-press', 'Arnold Press', 'shoulders:front delts', 'dumbbell', ''],
  ['machine-shoulder-press', 'Machine Shoulder Press', 'shoulders:front delts', 'machine', ''],
  ['lateral-raise', 'Lateral Raise', 'shoulders:side delts', 'dumbbell', 'side raise side delts lat raise'],
  ['cable-lateral-raise', 'Cable Lateral Raise', 'shoulders:side delts', 'cable', 'side delts'],
  ['front-raise', 'Front Raise', 'shoulders:front delts', 'dumbbell', 'front delts'],
  ['rear-delt-fly', 'Rear Delt Fly', 'shoulders:rear delts', 'dumbbell', 'reverse fly bent over'],
  ['reverse-pec-deck', 'Reverse Pec Deck', 'shoulders:rear delts', 'machine', 'rear delt machine'],
  ['face-pull', 'Face Pull', 'shoulders:rear delts', 'cable', 'rear delts rope'],
  ['upright-row', 'Upright Row', 'shoulders:side delts', 'barbell', ''],
  ['dumbbell-shrug', 'Dumbbell Shrug', 'shoulders:traps', 'dumbbell', 'traps'],
  ['barbell-shrug', 'Barbell Shrug', 'shoulders:traps', 'barbell', 'traps'],

  // legs
  ['back-squat', 'Back Squat', 'legs:quads', 'barbell', 'squat quads'],
  ['front-squat', 'Front Squat', 'legs:quads', 'barbell', 'quads'],
  ['leg-press', 'Leg Press', 'legs:quads', 'machine', 'quads'],
  ['hack-squat', 'Hack Squat', 'legs:quads', 'machine', 'quads'],
  ['goblet-squat', 'Goblet Squat', 'legs:quads', 'dumbbell', ''],
  ['romanian-deadlift', 'Romanian Deadlift', 'legs:hamstrings', 'barbell', 'rdl hamstrings stiff leg'],
  ['dumbbell-rdl', 'Dumbbell Romanian Deadlift', 'legs:hamstrings', 'dumbbell', 'rdl db hamstrings'],
  ['bulgarian-split-squat', 'Bulgarian Split Squat', 'legs:quads', 'dumbbell', 'bss'],
  ['walking-lunge', 'Walking Lunge', 'legs:glutes', 'dumbbell', 'lunges'],
  ['leg-extension', 'Leg Extension', 'legs:quads', 'machine', 'quads'],
  ['lying-leg-curl', 'Lying Leg Curl', 'legs:hamstrings', 'machine', 'hamstring curl'],
  ['seated-leg-curl', 'Seated Leg Curl', 'legs:hamstrings', 'machine', 'hamstring curl'],
  ['hip-thrust', 'Hip Thrust', 'legs:glutes', 'barbell', 'glutes'],
  ['hip-adduction', 'Hip Adduction', 'legs:inner thigh', 'machine', 'adductor inner thigh'],
  ['hip-abduction', 'Hip Abduction', 'legs:glutes', 'machine', 'abductor outer glutes'],
  ['standing-calf-raise', 'Standing Calf Raise', 'legs:calves', 'machine', 'calves'],
  ['seated-calf-raise', 'Seated Calf Raise', 'legs:calves', 'machine', 'calves soleus'],

  // triceps
  ['tricep-pushdown', 'Tricep Pushdown', 'triceps:lateral head', 'cable', 'rope pushdown push down'],
  ['overhead-tricep-extension', 'Overhead Tricep Extension', 'triceps:long head', 'cable', 'french press'],
  ['skull-crusher', 'Skull Crusher', 'triceps:long head', 'barbell', 'lying tricep extension ez'],
  ['close-grip-bench', 'Close-Grip Bench Press', 'triceps:lateral head', 'barbell', 'cgbp'],
  ['tricep-dip', 'Tricep Dip', 'triceps:lateral head', 'bodyweight', 'bench dips'],

  // core
  ['cable-crunch', 'Cable Crunch', 'core:upper abs', 'cable', 'abs'],
  ['hanging-leg-raise', 'Hanging Leg Raise', 'core:lower abs', 'bodyweight', 'abs'],
  ['ab-wheel', 'Ab Wheel Rollout', 'core:upper abs', 'bodyweight', 'abs'],
].map(([id, name, part, equip, aliases]) => { const [muscle, sub] = part.split(':'); return { id, name, muscle, sub, equip, aliases }; });

// body parts and their sub-muscles
const PARTS = {
  chest: ['upper chest', 'mid chest', 'lower chest'],
  biceps: ['long head', 'short head', 'brachialis'],
  back: ['upper back', 'lats', 'lower back'],
  shoulders: ['front delts', 'side delts', 'rear delts', 'traps'],
  legs: ['quads', 'hamstrings', 'glutes', 'inner thigh', 'calves'],
  triceps: ['long head', 'lateral head'],
  core: ['upper abs', 'lower abs'],
};
const MUSCLES = Object.keys(PARTS);

const DEFAULT_DAYS = [
  { id: 'd-chest-biceps', name: 'Chest + Biceps', exercises: [] },
  { id: 'd-shoulders-back', name: 'Shoulders + Back', exercises: [] },
  { id: 'd-legs', name: 'Legs', exercises: [] },
];
