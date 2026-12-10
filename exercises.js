// Built-in exercise library. Add your own from the Exercises page in the app.
// Fields: id, name, muscle, equipment, search aliases.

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
  ['barbell-bench-press', 'Barbell Bench Press', 'chest', 'barbell', 'flat bench bb'],
  ['incline-barbell-press', 'Incline Barbell Press', 'chest', 'barbell', 'incline bench bb'],
  ['decline-bench-press', 'Decline Bench Press', 'chest', 'barbell', ''],
  ['dumbbell-bench-press', 'Dumbbell Bench Press', 'chest', 'dumbbell', 'flat db'],
  ['incline-dumbbell-press', 'Incline Dumbbell Press', 'chest', 'dumbbell', 'incline db upper chest'],
  ['dumbbell-fly', 'Dumbbell Fly', 'chest', 'dumbbell', 'flye db'],
  ['cable-fly', 'Cable Fly', 'chest', 'cable', 'crossover flye'],
  ['pec-deck', 'Pec Deck', 'chest', 'machine', 'butterfly machine fly'],
  ['machine-chest-press', 'Machine Chest Press', 'chest', 'machine', 'hammer strength'],
  ['smith-incline-press', 'Smith Machine Incline Press', 'chest', 'smith', ''],
  ['chest-dip', 'Chest Dip', 'chest', 'bodyweight', 'dips parallel bars'],
  ['push-up', 'Push-up', 'chest', 'bodyweight', 'pushup press up'],

  // biceps
  ['barbell-curl', 'Barbell Curl', 'biceps', 'barbell', 'bb curl'],
  ['ez-bar-curl', 'EZ-Bar Curl', 'biceps', 'barbell', 'ez curl'],
  ['dumbbell-curl', 'Dumbbell Curl', 'biceps', 'dumbbell', 'db curl'],
  ['hammer-curl', 'Hammer Curl', 'biceps', 'dumbbell', 'neutral grip brachialis'],
  ['incline-dumbbell-curl', 'Incline Dumbbell Curl', 'biceps', 'dumbbell', ''],
  ['preacher-curl', 'Preacher Curl', 'biceps', 'barbell', 'scott curl ez'],
  ['machine-preacher-curl', 'Machine Preacher Curl', 'biceps', 'machine', ''],
  ['cable-curl', 'Cable Curl', 'biceps', 'cable', 'rope'],
  ['concentration-curl', 'Concentration Curl', 'biceps', 'dumbbell', ''],
  ['spider-curl', 'Spider Curl', 'biceps', 'dumbbell', ''],

  // back
  ['deadlift', 'Deadlift', 'back', 'barbell', 'conventional dl'],
  ['pull-up', 'Pull-up', 'back', 'bodyweight', 'pullup chin'],
  ['chin-up', 'Chin-up', 'back', 'bodyweight', 'chinup'],
  ['lat-pulldown', 'Lat Pulldown', 'back', 'cable', 'pull down lats'],
  ['close-grip-pulldown', 'Close-Grip Pulldown', 'back', 'cable', 'v bar lat'],
  ['barbell-row', 'Barbell Row', 'back', 'barbell', 'bent over row bb'],
  ['dumbbell-row', 'Dumbbell Row', 'back', 'dumbbell', 'one arm single arm db row'],
  ['seated-cable-row', 'Seated Cable Row', 'back', 'cable', 'low row'],
  ['t-bar-row', 'T-Bar Row', 'back', 'barbell', 'landmine'],
  ['chest-supported-row', 'Chest-Supported Row', 'back', 'machine', 'seal row machine row'],
  ['straight-arm-pulldown', 'Straight-Arm Pulldown', 'back', 'cable', 'pullover'],
  ['rack-pull', 'Rack Pull', 'back', 'barbell', ''],
  ['back-extension', 'Back Extension', 'back', 'bodyweight', 'hyperextension lower back'],

  // shoulders
  ['overhead-press', 'Overhead Press', 'shoulders', 'barbell', 'ohp military press standing'],
  ['seated-dumbbell-press', 'Seated Dumbbell Shoulder Press', 'shoulders', 'dumbbell', 'db ohp'],
  ['arnold-press', 'Arnold Press', 'shoulders', 'dumbbell', ''],
  ['machine-shoulder-press', 'Machine Shoulder Press', 'shoulders', 'machine', ''],
  ['lateral-raise', 'Lateral Raise', 'shoulders', 'dumbbell', 'side raise side delts lat raise'],
  ['cable-lateral-raise', 'Cable Lateral Raise', 'shoulders', 'cable', 'side delts'],
  ['front-raise', 'Front Raise', 'shoulders', 'dumbbell', 'front delts'],
  ['rear-delt-fly', 'Rear Delt Fly', 'shoulders', 'dumbbell', 'reverse fly bent over'],
  ['reverse-pec-deck', 'Reverse Pec Deck', 'shoulders', 'machine', 'rear delt machine'],
  ['face-pull', 'Face Pull', 'shoulders', 'cable', 'rear delts rope'],
  ['upright-row', 'Upright Row', 'shoulders', 'barbell', ''],
  ['dumbbell-shrug', 'Dumbbell Shrug', 'shoulders', 'dumbbell', 'traps'],
  ['barbell-shrug', 'Barbell Shrug', 'shoulders', 'barbell', 'traps'],

  // legs
  ['back-squat', 'Back Squat', 'legs', 'barbell', 'squat quads'],
  ['front-squat', 'Front Squat', 'legs', 'barbell', 'quads'],
  ['leg-press', 'Leg Press', 'legs', 'machine', 'quads'],
  ['hack-squat', 'Hack Squat', 'legs', 'machine', 'quads'],
  ['goblet-squat', 'Goblet Squat', 'legs', 'dumbbell', ''],
  ['romanian-deadlift', 'Romanian Deadlift', 'legs', 'barbell', 'rdl hamstrings stiff leg'],
  ['dumbbell-rdl', 'Dumbbell Romanian Deadlift', 'legs', 'dumbbell', 'rdl db hamstrings'],
  ['bulgarian-split-squat', 'Bulgarian Split Squat', 'legs', 'dumbbell', 'bss'],
  ['walking-lunge', 'Walking Lunge', 'legs', 'dumbbell', 'lunges'],
  ['leg-extension', 'Leg Extension', 'legs', 'machine', 'quads'],
  ['lying-leg-curl', 'Lying Leg Curl', 'legs', 'machine', 'hamstring curl'],
  ['seated-leg-curl', 'Seated Leg Curl', 'legs', 'machine', 'hamstring curl'],
  ['hip-thrust', 'Hip Thrust', 'legs', 'barbell', 'glutes'],
  ['hip-adduction', 'Hip Adduction', 'legs', 'machine', 'adductor inner thigh'],
  ['hip-abduction', 'Hip Abduction', 'legs', 'machine', 'abductor outer glutes'],
  ['standing-calf-raise', 'Standing Calf Raise', 'legs', 'machine', 'calves'],
  ['seated-calf-raise', 'Seated Calf Raise', 'legs', 'machine', 'calves soleus'],

  // triceps
  ['tricep-pushdown', 'Tricep Pushdown', 'triceps', 'cable', 'rope pushdown push down'],
  ['overhead-tricep-extension', 'Overhead Tricep Extension', 'triceps', 'cable', 'french press'],
  ['skull-crusher', 'Skull Crusher', 'triceps', 'barbell', 'lying tricep extension ez'],
  ['close-grip-bench', 'Close-Grip Bench Press', 'triceps', 'barbell', 'cgbp'],
  ['tricep-dip', 'Tricep Dip', 'triceps', 'bodyweight', 'bench dips'],

  // core
  ['cable-crunch', 'Cable Crunch', 'core', 'cable', 'abs'],
  ['hanging-leg-raise', 'Hanging Leg Raise', 'core', 'bodyweight', 'abs'],
  ['ab-wheel', 'Ab Wheel Rollout', 'core', 'bodyweight', 'abs'],
].map(([id, name, muscle, equip, aliases]) => ({ id, name, muscle, equip, aliases }));

const MUSCLES = ['chest', 'biceps', 'back', 'shoulders', 'legs', 'triceps', 'core'];

const DEFAULT_DAYS = [
  { id: 'd-chest-biceps', name: 'Chest + Biceps',
    exercises: ['barbell-bench-press', 'incline-dumbbell-press', 'cable-fly', 'barbell-curl', 'hammer-curl', 'incline-dumbbell-curl'] },
  { id: 'd-shoulders-back', name: 'Shoulders + Back',
    exercises: ['seated-dumbbell-press', 'lateral-raise', 'rear-delt-fly', 'lat-pulldown', 'barbell-row', 'seated-cable-row'] },
  { id: 'd-legs', name: 'Legs',
    exercises: ['back-squat', 'romanian-deadlift', 'leg-press', 'lying-leg-curl', 'leg-extension', 'standing-calf-raise'] },
];
