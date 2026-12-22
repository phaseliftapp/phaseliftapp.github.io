// Backup merging, kept free of browser and Firebase code.
// The saved data is flattened to items like "sessions/<id>", so two devices are merged item by item.
const LISTS = ['sessions', 'days', 'custom', 'overrides'], MAPS = ['settings', 'prefs'];

export const clone = x => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const equal = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => same(a[k], b[k]));

// a copy, because the app edits its data in place; the workout in progress is left out
export function flatten(state) {
  const items = {};
  for (const k of LISTS) for (const x of state[k]) items[`${k}/${x.id}`] = x;
  for (const k of MAPS) for (const id in state[k]) items[`${k}/${id}`] = state[k][id];
  return clone(items);
}
export function unflatten(items) {
  const state = {};
  for (const k of LISTS) state[k] = [];
  for (const k of MAPS) state[k] = {};
  for (const [key, x] of Object.entries(clone(items))) {
    const i = key.indexOf('/'), k = key.slice(0, i);
    if (LISTS.includes(k)) state[k].push(x);
    else if (MAPS.includes(k)) state[k][key.slice(i + 1)] = x;
  }
  return state;
}
// base is what both sides had at the last backup: an item only one side changed, added or deleted follows that side.
// Without a base (new or cleared device) nothing counts as deleted, and the backup wins where both have an item.
export function merge(base, mine, theirs) {
  const out = {};
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const theirsWins = k in base ? same(mine[k], base[k]) : k in theirs;
    const x = theirsWins ? theirs[k] : mine[k];
    if (x !== undefined) out[k] = x;
  }
  return out;
}
