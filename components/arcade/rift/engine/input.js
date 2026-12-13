// Controls -> { throttle, brake, steer (+ = left), handbrake, boost }. Keyboard, gamepad and touch are merged.
// Touch: drag anywhere on the left half to steer (analog, from where the thumb lands); GAS / BRAKE / DRIFT / NITRO on
// the right. Auto-gas (on by default on touch) holds the throttle unless BRAKE is pressed.
export function makeInput(root, { onKey } = {}) {
  const keys = new Set();
  const down = (e) => {
    if (e.target?.matches?.("input,select,textarea")) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey?.(e.code);
    keys.add(e.code);
  };
  const up = (e) => keys.delete(e.code);
  const blur = () => keys.clear();
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  window.addEventListener("blur", blur);

  // Touch layer.
  const touchy = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1;
  const pad = { steer: 0, gas: false, brake: false, drift: false, nitro: false, auto: true };
  const layer = document.createElement("div");
  layer.className = "rr-touch";
  layer.hidden = true;
  layer.innerHTML = `
    <div class="rr-steer"><div class="rr-wheel"><i></i></div><span>Drag to steer</span></div>
    <div class="rr-pedals">
      <button class="rr-nitro" data-k="nitro" aria-label="Nitro">NITRO</button>
      <button class="rr-drift" data-k="drift" aria-label="Drift">DRIFT</button>
      <button class="rr-brake" data-k="brake" aria-label="Brake">BRAKE</button>
      <button class="rr-gas" data-k="gas" aria-label="Gas">GAS</button>
    </div>`;
  root.append(layer);
  const zone = layer.querySelector(".rr-steer"),
    wheel = layer.querySelector(".rr-wheel");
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
  for (const b of layer.querySelectorAll("button")) {
    const k = b.dataset.k;
    const set = (v) => (e) => {
      e.preventDefault();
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
    if (e.pointerType === "touch") touchUsed = true;
  };
  window.addEventListener("pointerdown", sawTouch);

  let prevPadButtons = [];
  function gamepad() {
    const gp = navigator.getGamepads?.()?.find((g) => g && g.connected);
    if (!gp) return null;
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
      layer.hidden = !(v && touchUsed);
    },
    setAutoGas(v) {
      pad.auto = v;
    },
    read() {
      const k = (...c) => c.some((x) => keys.has(x));
      let steer = (k("ArrowLeft", "KeyA") ? 1 : 0) - (k("ArrowRight", "KeyD") ? 1 : 0);
      let throttle = k("ArrowUp", "KeyW") ? 1 : 0,
        brake = k("ArrowDown", "KeyS") ? 1 : 0;
      let handbrake = k("Space"),
        boost = k("ShiftLeft", "ShiftRight", "KeyN");
      const g = gamepad();
      if (g) {
        if (Math.abs(g.steer) > Math.abs(steer)) steer = g.steer;
        throttle = Math.max(throttle, g.throttle);
        brake = Math.max(brake, g.brake);
        handbrake ||= g.handbrake;
        boost ||= g.boost;
      }
      if (!layer.hidden) {
        if (Math.abs(pad.steer) > Math.abs(steer)) steer = pad.steer;
        if (pad.gas || (pad.auto && !pad.brake)) throttle = 1;
        if (pad.brake) brake = 1;
        handbrake ||= pad.drift;
        boost ||= pad.nitro;
      }
      return { throttle, brake, steer, handbrake, boost };
    },
    dispose() {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", sawTouch);
      layer.remove();
    },
  };
}
