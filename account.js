// Google sign-in and online backup. Kept apart from app.js so logging never depends on it.
import config from './firebase-config.js?v=1';
import { clone, equal, flatten, merge, unflatten } from './sync.js?v=1';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const $ = s => document.querySelector(s);
const button = $('#account-btn'), dialog = $('#account'), store = window.store;
const say = text => { dialog.querySelector('p').textContent = text; };
const OFFLINE = 'No connection. Try again when you are online.';
const ERRORS = {
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, then try again.',
  'auth/network-request-failed': OFFLINE,
};
let app, sdk, auth, db;

/* ---------- header button and panel ---------- */
let busy = false, again = false, problem = '', timer;
const changed = () => !equal(flatten(store.get()), (store.get().sync || {}).items || {});

function show() {
  const user = auth && auth.currentUser, { sync } = store.get();
  const pending = !!user && (!!problem || !sync || changed());
  const name = user ? (user.displayName || user.email).split(/[ @]/)[0] : ''; // first name, or the start of the email
  button.querySelector('span').textContent = name;
  button.querySelector('i').textContent = name.slice(0, 1);
  button.classList.toggle('pending', pending);
  button.setAttribute('aria-label', user ? `${name}, account${pending ? ', not backed up yet' : ''}` : 'Sign in');
  dialog.querySelector('h3').textContent = user ? user.displayName || 'Signed in' : 'Sign in to PhaseLift';
  say(!user ? 'Back up your workouts automatically and see them on all your devices.'
    : `${user.email}. ` + (busy ? 'Backing up…'
      : pending ? `Not backed up yet. ${problem || 'It will be in a moment.'}`
      : `Backed up ${new Date(sync.at).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}.`));
  $('#google').hidden = !!user;
  $('#sign-out').hidden = !user;
}

/* ---------- backup ---------- */
async function backup(user) {
  if (!db) { const lib = await import(SDK + 'firebase-firestore-lite.js'); db = { ...lib, at: lib.getFirestore(app) }; }
  const { sync } = store.get(), base = sync ? sync.items : {}, mine = flatten(store.get());
  const ref = db.doc(db.at, 'users', user.uid);
  // read, merge and write as one step, so two devices can't overwrite each other
  const merged = await db.runTransaction(db.at, async tx => {
    const snap = await tx.get(ref), theirs = snap.exists() ? JSON.parse(snap.data().items) : {};
    const all = merge(base, mine, theirs);
    if (!snap.exists() || !equal(all, theirs)) tx.set(ref, { items: JSON.stringify(all), savedAt: db.serverTimestamp() });
    return all;
  });
  if (auth.currentUser !== user) return;
  const now = flatten(store.get()), next = merge(mine, now, merged); // keep edits made while it was uploading
  store.apply(equal(next, now) ? null : unflatten(next), { uid: user.uid, at: Date.now(), items: clone(merged) });
}
async function sync() {
  const user = auth && auth.currentUser;
  if (!user) return;
  if (busy) { again = true; return; }
  if (!navigator.onLine) { problem = 'It will be when you are online.'; return show(); }
  busy = true; show();
  try {
    await Promise.race([backup(user), new Promise((_, no) => setTimeout(no, 20000, { code: 'timeout' }))]);
    problem = '';
  } catch (e) { problem = `It will try again (${e.code || e.message}).`; clearTimeout(timer); timer = setTimeout(sync, 60000); }
  busy = false; show();
  if (again) { again = false; sync(); }
}
window.addEventListener('saved', () => { // the app changed something: back it up once you pause
  clearTimeout(timer);
  timer = setTimeout(() => { if (auth && auth.currentUser) changed() ? sync() : show(); }, 1500);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden || changed()) sync(); });
window.addEventListener('offline', show);
window.addEventListener('online', () => connect().then(sync, () => {}));

/* ---------- sign-in ---------- */
function onUser(user) {
  const { sync: last } = store.get();
  if (user && last && last.uid !== user.uid) { // someone else's workouts are on this device
    const lost = changed() ? ' Some of them are not backed up and will be lost.' : ' They stay in that account.';
    if (!confirm(`This device has workouts from another account. Remove them from this device and use ${user.email}?${lost}`)) return sdk.signOut(auth);
    store.reset();
  }
  problem = '';
  show(); sync();
}
async function connect() {
  if (auth) return;
  const [core, lib] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]);
  if (auth) return;
  app = core.initializeApp(config); sdk = lib; auth = sdk.getAuth(app);
  sdk.onAuthStateChanged(auth, onUser);
}
// the Google window must open straight from the tap, so the SDK is loaded beforehand
const attempt = action => () => auth && navigator.onLine
  ? action().catch(e => say(ERRORS[e.code] || `Sign-in failed (${e.code || e.message}).`))
  : say(OFFLINE);

button.onclick = () => { show(); dialog.showModal(); connect().catch(() => {}); };
$('#google').onclick = attempt(() => sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider()));
$('#sign-out').onclick = attempt(() => sdk.signOut(auth));
show();
connect().catch(() => {}); // offline: the app works without it
