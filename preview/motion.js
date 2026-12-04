/* TEST: the phone's own movement. tip: which way it's being tipped from how you've been holding it (x to the right, y to the
   top of the screen, in m/s²), so it works however you sit. push: the same with quick shakes in it, and z out of the screen.
   An iPhone has to be asked first, from a tap (ask). */
const DM = window.DeviceMotionEvent, touch = navigator.maxTouchPoints > 0;
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
export const motion = {
  on: false, tip: { x: 0, y: 0 }, push: { x: 0, y: 0, z: 0 }, jolt: 0, last: 0, shaken: null, changed: null,
  can: !!DM && touch, asks: !!DM && touch && typeof DM.requestPermission === 'function',
  async ask() {
    if (!motion.can) return false;
    if (motion.asks) { let said; try { said = await DM.requestPermission(); } catch (e) { return false; } if (said !== 'granted') { motion.asks = motion.can = false; if (motion.changed) motion.changed(); return false; } }
    addEventListener('devicemotion', hear); return true;
  },
  // one reading, in the screen's own directions: the way things in the phone are pulled
  feel(x, y, z, dt) {
    if (!base) { base = [x, y, z]; calm = [x, y, z]; }
    const a = [x, y, z], slow = 1 - Math.exp(-dt / 2.6), quick = 1 - Math.exp(-dt / .07), mid = 1 - Math.exp(-dt / .35);
    base = base.map((b, i) => b + (a[i] - b) * slow); calm = calm.map((b, i) => b + (a[i] - b) * mid);
    motion.tip.x += (x - base[0] - motion.tip.x) * quick; motion.tip.y += (y - base[1] - motion.tip.y) * quick;
    motion.push = { x: x - calm[0], y: y - calm[1], z: z - calm[2] };
    motion.jolt = Math.hypot(...Object.values(motion.push)); motion.last = performance.now();
    if (!motion.on) { motion.on = true; if (motion.changed) motion.changed(); }
    if (motion.jolt > 11 && motion.shaken) motion.shaken();
  },
};
let base = null, calm = null, then = 0;
function hear(e) {
  const a = e.accelerationIncludingGravity; if (!a || a.x === null) return;
  const s = iOS ? 1 : -1, th = ((screen.orientation ? screen.orientation.angle : window.orientation) || 0) * Math.PI / 180, c = Math.cos(th), n = Math.sin(th);
  const now = performance.now(), dt = Math.min(.1, (now - then) / 1000 || .016); then = now;
  motion.feel(s * (a.x * c - a.y * n), s * (a.x * n + a.y * c), s * a.z, dt);
}
// (no need to ask, or already said yes to)
if (motion.can) { if (!motion.asks) motion.ask(); else DM.requestPermission().then((s) => { if (s === 'granted') addEventListener('devicemotion', hear); }, () => {}); }
