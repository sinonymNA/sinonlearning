// Tilt steering math (pure). The phone is held like a steering wheel, in either landscape direction and at any
// lean-back angle. From the DeviceOrientation angles we find which way is "up" in the plane of the screen; the
// wheel angle is how far that has rotated. Using orientation angles (not raw accelerometer values) keeps iOS and
// Android consistent: their accelerometer signs differ, their orientation angles do not.
const RAD = Math.PI / 180;

/** World "up" in screen coordinates (x right, y up), with how upright the screen is (0 flat .. 1 vertical).
 *  beta, gamma: DeviceOrientationEvent degrees. screen: screen.orientation.angle (0, 90, 180, 270). */
export function screenUp(beta, gamma, screen = 0) {
  const b = beta * RAD,
    g = gamma * RAD;
  // Up vector in the device frame for the Z-X'-Y'' (alpha, beta, gamma) convention.
  const dx = -Math.sin(g) * Math.cos(b),
    dy = Math.sin(b);
  const a = screen * RAD;
  const sx = dx * Math.cos(a) - dy * Math.sin(a),
    sy = dx * Math.sin(a) + dy * Math.cos(a);
  return { x: sx, y: sy, upright: Math.hypot(sx, sy) };
}

/** Wheel angle in degrees: 0 = level, positive = turned clockwise (a right turn). null when the phone is too flat to tell. */
export function wheelAngle(beta, gamma, screen = 0) {
  const u = screenUp(beta, gamma, screen);
  if (u.upright < 0.22) return null;
  return Math.atan2(-u.x, u.y) / RAD;
}

export const TILT = { dead: 2.5, full: 26, curve: 1.35 };

/** Steering input (-1..1, + = left as in the car model) from a wheel angle and the calibrated neutral angle. */
export function tiltSteer(angle, neutral = 0, opts = TILT) {
  if (angle === null || angle === undefined) return 0;
  let d = angle - neutral;
  d = ((d + 540) % 360) - 180; // wrap
  const m = Math.abs(d);
  if (m <= opts.dead) return 0;
  const k = Math.min(1, (m - opts.dead) / (opts.full - opts.dead)) ** opts.curve;
  return -Math.sign(d) * k;
}
