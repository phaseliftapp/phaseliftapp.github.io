# PhaseLift

PhaseLift: Progressive Overload.

A minimal weight-training log that tells you what to lift next week, and doesn't let one bad week drag your targets down.

## How progression works

Each exercise has a **working weight** and a rep range (default 7–10, editable globally or per exercise).

| Last session | Next week |
|---|---|
| Every set hit the top of the rep range | ↑ add one step (2.5 kg barbell, 2 kg dumbbell, 5 kg machine; editable) |
| Best set inside the range | = same weight, beat your reps |
| Below the minimum, or you dropped the weight | ↻ keep the working weight and retry it |
| Two bad sessions in a row | ↓ step down to what you actually managed, then build back up |
| Marked **off day** (tired, underfed) | kept in history, ignored for progression |

The trend chart uses estimated 1-rep max (Epley), so different weight × rep combinations are comparable.

## Features

- Create a routine (name + exercises), open it from the Workout screen or start the one that is up next; rename or delete it under **edit**
- Add or remove exercises mid-workout; at finish, choose to update the routine or keep the change to that workout only
- Each exercise has a coloured body-part icon on a line that fills in as you tick sets; tap an exercise for past sets, rest time, off day and adding or removing sets
- Workout timer from start to finish, saved in history; finishing shows time, sets, total weight and new bests
- A weekly goal on the first page (set it in settings); tap a trained day to see its workout
- Your last two results stand beside each set
- Rest countdown after each ticked set, with a rest time per exercise and a default in settings
- ~75 built-in exercises with search (aliases like "rdl", "ohp"), plus custom exercises
- Weights prefilled with next week's target; in-progress workouts survive a refresh
- Per-exercise rep range, weight step, and manual "next weight" override
- Stats: weight, sets or time per week for 12 weeks, calendar of gym days, and for the last 4 weeks a hexagon body heat map (cool = lacking, warm = trained) with sets, volume and strength change per body part; tap one to see its sub-muscles
- History, strength trend chart per exercise, JSON export / import
- Light and dark mode (follows your device, or pick one in settings), works at phone width
- Installs as an app from the browser (**Add to Home Screen**) and opens without a connection
- Optional Google sign-in from the header: backs up after each change, restores on a new or cleared device and keeps devices in step; a dot on the icon means something is not backed up yet

## Run it

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765. It can also be hosted as-is on GitHub Pages.

Data is stored in the browser's `localStorage`, so logging works offline. When you are signed in it is also backed up to Firestore, one document per person (`users/<uid>`, up to 1 MB, roughly 1,400 workouts). Devices are merged item by item, so workouts logged in two places are both kept. A workout in progress is backed up once you finish it. **export backup** in settings saves a copy as a file.

`firestore.rules` holds the access rules; paste it into Firebase console → Firestore → Rules after changing it.

## Files

- `index.html`: page shell
- `style.css`: styles
- `exercises.js`: exercise library, default weight steps
- `body.js`: body figure for the stats heat map
- `app.js`: progression engine, views and storage
- `account.js`, `firebase-config.js`: Google sign-in and online backup
- `sync.js`: merges a device with its backup
- `manifest.webmanifest`, `sw.js`, `icon-*.png`: installable app and offline loading

When a file changes, raise its `?v=` number where it is loaded; the offline copy is replaced by that number.
