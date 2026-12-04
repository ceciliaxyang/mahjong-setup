/* The phone's own movement, for the iPhone app only (its native side calls phoneMoved: ios/App/App/SceneDelegate.swift), so the
   website never has to ask for it. tip: which way it's being tipped from how you've been holding it (x to the right, y to the
   top of the screen, in m/s²), so it works however you sit. push: the same with quick shakes in it, and z out of the screen. */
export const motion = {
  on: false, tip: { x: 0, y: 0 }, push: { x: 0, y: 0, z: 0 }, jolt: 0, last: 0, shaken: null, wanted: () => false,
  // one reading, in the screen's own directions: the way things in the phone are pulled
  feel(x, y, z, dt) {
    const a = [x, y, z], slow = 1 - Math.exp(-dt / 2.6), quick = 1 - Math.exp(-dt / .07), mid = 1 - Math.exp(-dt / .35);
    if (!base || dt > .25) { base = a; calm = a; motion.tip = { x: 0, y: 0 }; }   // (the first, or the first for a while)
    base = base.map((b, i) => b + (a[i] - b) * slow); calm = calm.map((b, i) => b + (a[i] - b) * mid);
    motion.tip.x += (x - base[0] - motion.tip.x) * quick; motion.tip.y += (y - base[1] - motion.tip.y) * quick;
    motion.push = { x: x - calm[0], y: y - calm[1], z: z - calm[2] };
    motion.jolt = Math.hypot(...Object.values(motion.push)); motion.last = performance.now(); motion.on = true;
    if (motion.jolt > 11 && motion.shaken) motion.shaken();
  },
};
let base = null, calm = null, then = 0;
// from the app, in g's, in the phone's own directions. Says whether it's wanted just now (if not, the app hardly sends any)
window.phoneMoved = (x, y, z) => {
  const th = ((screen.orientation ? screen.orientation.angle : window.orientation) || 0) * Math.PI / 180, c = Math.cos(th), n = Math.sin(th), G = 9.81;
  const now = performance.now(), dt = then ? (now - then) / 1000 : 1; then = now;
  motion.feel(G * (x * c - y * n), G * (x * n + y * c), G * z, dt);
  return !!motion.wanted();
};
