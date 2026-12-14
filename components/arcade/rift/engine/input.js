import { wheelAngle, tiltSteer, TILT } from "../../../../arcade-server/rift/tilt.mjs";
// Controls -> { throttle, brake, steer (+ = left), handbrake, boost }. Keyboard, gamepad and touch are merged.
// Touch: drag anywhere on the left half to steer (analog, from where the thumb lands); GAS / BRAKE / DRIFT / NITRO on
// the right. Auto-gas (on by default on touch) holds the throttle unless BRAKE is pressed.
export function makeInput(root, { onKey } = {}) {
  const keys = new Set();
  const DRIVE = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "Space"];
  const down = (e) => {
    if (e.target?.matches?.("input,select,textarea")) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    // Driving with the keyboard hands control back from the touch layer (a touchscreen laptop someone tapped once):
    // no auto-gas, no tilt steering while you are on the keys.
    if (touchUsed && DRIVE.includes(e.code)) {
      touchUsed = false;
      layer.hidden = true;
    }
    if (!e.repeat) onKey?.(e.code);
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  const blur = () => keys.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);

  // Touch layer. Steering is either "pad" (drag on the left half) or "tilt" (hold the phone like a wheel).
  // Only a phone or tablet (coarse primary pointer) starts with touch controls. A laptop or Chromebook with a touchscreen
  // reports maxTouchPoints > 1 too, but is driven with the keyboard: it gets touch controls only once the screen is
  // actually touched (otherwise auto-gas and the lid's motion sensor would drive the car on their own).
  const touchy = matchMedia("(pointer: coarse)").matches;
  let wantTouch = false; // the game wants touch controls on screen (racing)
  const pad = { steer: 0, gas: false, brake: false, drift: false, nitro: false, auto: true, mode: "pad" };
  const layer = document.createElement("div");
  layer.className = "rr-touch";
  layer.hidden = true;
  layer.innerHTML = `
    <div class="rr-steer"><div class="rr-wheel"><i></i></div><span>Drag to steer</span></div>
    <div class="rr-tiltbar" aria-hidden="true"><i></i></div>
    <button class="rr-recenter" aria-label="Recenter tilt">CENTER</button>
    <div class="rr-pedals rr-pl">
      <button class="rr-brake" data-k="brake" aria-label="Brake">BRAKE</button>
      <button class="rr-gas" data-k="gas" aria-label="Gas">GAS</button>
    </div>
    <div class="rr-pedals rr-pr">
      <button class="rr-nitro" data-k="nitro" aria-label="Nitro">NITRO</button>
      <button class="rr-drift" data-k="drift" aria-label="Drift">DRIFT</button>
    </div>`;
  root.append(layer);
  const zone = layer.querySelector(".rr-steer"),
    wheel = layer.querySelector(".rr-wheel"),
    tiltBar = layer.querySelector(".rr-tiltbar i");
  let steerId = null,
    sx = 0;
  zone.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    steerId = e.pointerId;
    sx = e.clientX;
    zone.setPointerCapture(e.pointerId);
    wheel.style.left = e.clientX - zone.getBoundingClientRect().left + "px";
    wheel.classList.add("on");
  });
  zone.addEventListener("pointermove", (e) => {
    if (e.pointerId !== steerId) return;
    const d = (e.clientX - sx) / 70;
    pad.steer = -Math.max(-1, Math.min(1, Math.abs(d) < 0.08 ? 0 : d));
    wheel.querySelector("i").style.transform = `rotate(${-pad.steer * 90}deg)`;
  });
  const endSteer = (e) => {
    if (e.pointerId !== steerId) return;
    steerId = null;
    pad.steer = 0;
    wheel.classList.remove("on");
    wheel.querySelector("i").style.transform = "";
  };
  zone.addEventListener("pointerup", endSteer);
  zone.addEventListener("pointercancel", endSteer);
  for (const b of layer.querySelectorAll("[data-k]")) {
    const k = b.dataset.k;
    const set = (v) => (e) => {
      e.preventDefault();
      if (v && !pad[k]) buzz(8);
      pad[k] = v;
      b.classList.toggle("on", v);
    };
    b.addEventListener("pointerdown", set(true));
    b.addEventListener("pointerup", set(false));
    b.addEventListener("pointercancel", set(false));
    b.addEventListener("pointerleave", set(false));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  let touchUsed = touchy;
  const sawTouch = (e) => {
    if (e.pointerType !== "touch" || touchUsed) return;
    touchUsed = true;
    if (wantTouch) layer.hidden = false;
  };
  window.addEventListener("pointerdown", sawTouch);

  // Tilt: DeviceOrientation -> wheel angle -> steering, calibrated to how the phone is held at the start.
  const tilt = { angle: null, neutral: null, steer: 0, last: 0, listening: false, sens: 1, smooth: 0.45 };
  const screenAngle = () => (screen.orientation?.angle ?? window.orientation ?? 0) % 360;
  const onOrient = (e) => {
    if (e.beta === null || e.gamma === null) return;
    tilt.angle = wheelAngle(e.beta, e.gamma, (screenAngle() + 360) % 360);
    tilt.last = performance.now();
    if (tilt.neutral === null && tilt.angle !== null) tilt.neutral = clampNeutral(tilt.angle);
  };
  // A small lean at calibration is fine; a big one is almost certainly a mid-turn grab, so cap it.
  // A deliberate CENTER press may set any comfortable hold (up to 40 degrees).
  const clampNeutral = (a, lim = 12) => Math.max(-lim, Math.min(lim, a));
  layer.querySelector(".rr-recenter").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    recenter(true);
  });
  function recenter(manual = false) {
    if (tilt.angle !== null) tilt.neutral = clampNeutral(tilt.angle, manual ? 40 : 12);
    if (manual) buzz(15);
  }
  function listenTilt() {
    if (tilt.listening) return;
    tilt.listening = true;
    window.addEventListener("deviceorientation", onOrient);
  }
  /** Must be called from a tap (iOS asks for permission). Resolves "on", "denied" or "unsupported". */
  function enableTilt() {
    if (typeof window.DeviceOrientationEvent === "undefined") return Promise.resolve("unsupported");
    const ask = window.DeviceOrientationEvent.requestPermission;
    if (typeof ask === "function")
      return ask()
        .then((r) => (r === "granted" ? (listenTilt(), "on") : "denied"))
        .catch(() => "denied");
    listenTilt();
    return Promise.resolve("on");
  }
  function setMode(m) {
    pad.mode = m;
    layer.classList.toggle("tilt", m === "tilt");
    if (m === "tilt") listenTilt();
  }
  function buzz(ms) {
    if (pad.haptics && touchUsed) navigator.vibrate?.(ms);
  }

  let prevPadButtons = [];
  // A pad only counts once it has been used: some devices show up as gamepads with an axis or trigger stuck off-centre
  // (a phantom "steer left, full gas"). Until a button changes or a stick moves from where it sat, it is ignored.
  const padSeen = new Map();
  function gamepad() {
    const gp = navigator.getGamepads?.()?.find((g) => g && g.connected && g.mapping === "standard");
    if (!gp) return null;
    let st = padSeen.get(gp.index);
    if (!st || st.id !== gp.id) padSeen.set(gp.index, (st = { id: gp.id, axes: [...gp.axes], buttons: gp.buttons.map((x) => x.value), live: false }));
    if (!st.live) {
      st.live = gp.axes.some((a, i) => Math.abs(a - (st.axes[i] ?? 0)) > 0.35) || gp.buttons.some((x, i) => Math.abs(x.value - (st.buttons[i] ?? 0)) > 0.5);
      if (!st.live) return null;
    }
    const b = (i) => gp.buttons[i]?.value ?? 0;
    const pressed = gp.buttons.map((x) => x.pressed);
    // Start (9) pauses, Y (3) camera, Back (8) reset.
    for (const [i, code] of [[9, "Escape"], [3, "KeyC"], [8, "KeyR"]]) if (pressed[i] && !prevPadButtons[i]) onKey?.(code);
    prevPadButtons = pressed;
    const sx = gp.axes[0] ?? 0;
    return { throttle: b(7), brake: b(6), steer: -(Math.abs(sx) < 0.08 ? 0 : sx), handbrake: b(0) > 0.5 || b(5) > 0.5, boost: b(2) > 0.5 || b(1) > 0.5 };
  }

  return {
    get touch() {
      return touchUsed;
    },
    showTouch(v) {
      wantTouch = v;
      layer.hidden = !(v && touchUsed);
    },
    setAutoGas(v) {
      pad.auto = v;
    },
    setHaptics(v) {
      pad.haptics = v;
    },
    setSteerMode: setMode,
    setTiltSensitivity(v) {
      tilt.sens = v;
    },
    /** Tilt smoothing per frame (0..1, lower = calmer): the rig asks for a calmer wheel than the cars. */
    setTiltSmoothing(v) {
      tilt.smooth = v;
    },
    enableTilt,
    recenter,
    /** Tilt status for the UI: is it on, and has the phone sent any readings recently? */
    tiltState() {
      return { mode: pad.mode, seen: tilt.last > 0, live: performance.now() - tilt.last < 1000, angle: tilt.angle, neutral: tilt.neutral, steer: tilt.steer };
    },
    buzz,
    /** Is this key held right now? (e.g. "KeyB" to look back) */
    held: (code) => keys.has(code),
    read() {
      const k = (...c) => c.some((x) => keys.has(x));
      let steer = (k("ArrowLeft", "KeyA") ? 1 : 0) - (k("ArrowRight", "KeyD") ? 1 : 0);
      let throttle = k("ArrowUp", "KeyW") ? 1 : 0,
        brake = k("ArrowDown", "KeyS") ? 1 : 0;
      let handbrake = k("Space"),
        boost = k("ShiftLeft", "ShiftRight", "KeyN");
      let cruise = false;
      const g = gamepad();
      if (g) {
        if (Math.abs(g.steer) > Math.abs(steer)) steer = g.steer;
        throttle = Math.max(throttle, g.throttle);
        brake = Math.max(brake, g.brake);
        handbrake ||= g.handbrake;
        boost ||= g.boost;
      }
      if (!layer.hidden) {
        if (pad.mode === "tilt") {
          const full = TILT.full / tilt.sens;
          const target = tiltSteer(tilt.angle, tilt.neutral ?? 0, { ...TILT, full: Math.max(TILT.dead + 4, full) });
          tilt.steer += (target - tilt.steer) * tilt.smooth; // light smoothing: sensors jitter, steering should not
          tiltBar.style.transform = `translateX(${-tilt.steer * 50}%)`;
          if (Math.abs(tilt.steer) > Math.abs(steer)) steer = tilt.steer;
        } else if (Math.abs(pad.steer) > Math.abs(steer)) steer = pad.steer;
        // auto-gas with no pedal pressed is "cruise": Long Haul's cruise control may set the speed instead of flooring it
        cruise = pad.auto && !pad.gas && !pad.brake && !throttle && !brake;
        if (pad.gas || (pad.auto && !pad.brake)) throttle = 1;
        if (pad.brake) brake = 1;
        handbrake ||= pad.drift;
        boost ||= pad.nitro;
      }
      return { throttle, brake, steer, handbrake, boost, cruise };
    },
    dispose() {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", sawTouch);
      window.removeEventListener("deviceorientation", onOrient);
      layer.remove();
    },
  };
}
