// Google sign-in. Kept apart from app.js so logging never depends on it.
import config from './firebase-config.js?v=1';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const $ = s => document.querySelector(s);
const button = $('#account-btn'), dialog = $('#account');
const say = text => { dialog.querySelector('p').textContent = text; };
const ERRORS = {
  'auth/popup-closed-by-user': 'Sign-in was cancelled.',
  'auth/cancelled-popup-request': 'Sign-in was cancelled.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, then try again.',
  'auth/network-request-failed': 'No connection. Try again when you are online.',
};
let sdk, auth;

function show(user) {
  const name = user ? (user.displayName || user.email).split(/[ @]/)[0] : ''; // first name, or the start of the email
  button.querySelector('span').textContent = name;
  button.querySelector('i').textContent = name.slice(0, 1);
  button.setAttribute('aria-label', user ? `${name}, account` : 'Sign in');
  dialog.querySelector('h3').textContent = user ? user.displayName || 'Signed in' : 'Sign in to PhaseLift';
  say(`${user ? `${user.email}. ` : ''}Online backup is not ready yet, so workouts are still saved only on this device.`);
  $('#google').hidden = !!user;
  $('#sign-out').hidden = !user;
}
async function connect() {
  if (auth) return;
  const [app, lib] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]);
  if (auth) return;
  sdk = lib; auth = sdk.getAuth(app.initializeApp(config));
  sdk.onAuthStateChanged(auth, show);
}
// the Google window must open straight from the tap, so the SDK is loaded beforehand
const attempt = action => () => auth && navigator.onLine
  ? action().catch(e => say(ERRORS[e.code] || `Sign-in failed (${e.code || e.message}).`))
  : say(ERRORS['auth/network-request-failed']);

button.onclick = () => { show(auth && auth.currentUser); dialog.showModal(); connect().catch(() => {}); };
$('#google').onclick = attempt(() => sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider()));
$('#sign-out').onclick = attempt(() => sdk.signOut(auth));
show(null);
connect().catch(() => {}); // offline: the app works without it
