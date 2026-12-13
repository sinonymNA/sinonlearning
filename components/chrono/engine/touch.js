// Touch controls for phones and tablets.
// Left half: a floating analog stick (appears under the thumb). Right half: drag to look around.
// Buttons send the same key codes as the keyboard, so every action has one code path in the game.
export const isTouchDevice = () =>
  typeof matchMedia !== "undefined" && (matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1);

export function touchControls(root, target, opts) {
  const pad = { x: 0, y: 0 },
    signal = new AbortController(),
    on = (n, e, f) => n.addEventListener(e, f, { signal: signal.signal, passive: false });
  const layer = document.createElement("div");
  layer.className = "touch";
  layer.hidden = true;
  layer.innerHTML = `
    <div class="t-stick" hidden><i></i></div>
    <div class="rotate-hint">Turn your phone sideways for the widest view</div>
    <div class="t-top">
      <button data-key="Escape" aria-label="Pause">II</button>
      <button data-key="KeyM" aria-label="Map">Map</button>
      <button data-key="Tab" aria-label="Journal">Notes</button>
      <button data-key="KeyC" aria-label="Camera">Cam</button>
      <button data-key="KeyF" aria-label="Lights" data-drive>Lights</button>
    </div>
    <div class="t-pad">
      <button class="t-act" data-key="KeyE" hidden></button>
      <button class="t-hold" data-key="Space" data-hold></button>
      <button class="t-run" data-key="ShiftLeft" data-toggle data-walk>Run</button>
    </div>`;
  root.append(layer);
  const stick = layer.querySelector(".t-stick"),
    knob = stick.firstElementChild,
    act = layer.querySelector(".t-act"),
    hold = layer.querySelector(".t-hold"),
    run = layer.querySelector(".t-run");
  const send = (type, code) => target.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));
  for (const b of layer.querySelectorAll("button")) {
    const code = b.dataset.key;
    if (b.dataset.hold !== undefined) {
      on(b, "pointerdown", (e) => {
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        b.classList.add("down");
        send("keydown", code);
      });
      const up = () => {
        b.classList.remove("down");
        send("keyup", code);
      };
      on(b, "pointerup", up);
      on(b, "pointercancel", up);
    } else if (b.dataset.toggle !== undefined) {
      on(b, "pointerdown", (e) => {
        e.preventDefault();
        const down = !b.classList.contains("down");
        b.classList.toggle("down", down);
        send(down ? "keydown" : "keyup", code);
      });
    } else
      on(b, "pointerdown", (e) => {
        e.preventDefault();
        send("keydown", code);
        send("keyup", code);
      });
  }
  // Stick and look share the canvas: whichever half a finger lands on decides what it does until it lifts.
  const R = 56,
    fingers = new Map();
  on(target, "pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    e.preventDefault();
    const left = e.clientX < root.clientWidth * 0.45 && ![...fingers.values()].some((f) => f.stick);
    fingers.set(e.pointerId, { stick: left, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY });
    target.setPointerCapture?.(e.pointerId);
    if (left) {
      stick.hidden = false;
      stick.style.left = e.clientX + "px";
      stick.style.top = e.clientY + "px";
      knob.style.transform = "";
    }
  });
  on(target, "pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    e.preventDefault();
    if (f.stick) {
      let dx = e.clientX - f.x,
        dy = e.clientY - f.y;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        dx *= R / d;
        dy *= R / d;
      }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const m = Math.hypot(dx, dy) / R,
        dead = 0.12,
        k = m < dead ? 0 : (m - dead) / (1 - dead) / (m || 1);
      pad.x = (dx / R) * k;
      pad.y = (-dy / R) * k;
    } else {
      opts.look(e.clientX - f.lx, e.clientY - f.ly);
      f.lx = e.clientX;
      f.ly = e.clientY;
    }
  });
  const lift = (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    fingers.delete(e.pointerId);
    if (f.stick) {
      pad.x = pad.y = 0;
      stick.hidden = true;
    }
  };
  on(target, "pointerup", lift);
  on(target, "pointercancel", lift);
  // Stop the page from scrolling, zooming or showing the long-press menu while playing.
  on(layer, "contextmenu", (e) => e.preventDefault());
  on(target, "contextmenu", (e) => e.preventDefault());

  return {
    pad,
    /** Called every HUD refresh: action label (or ""), and whether we are driving / playing. */
    update(action, driving, playing) {
      layer.hidden = !playing;
      act.hidden = !action;
      if (action) act.textContent = action;
      hold.textContent = driving ? "Brake" : "Jump";
      for (const b of layer.querySelectorAll("[data-drive]")) b.hidden = !driving;
      for (const b of layer.querySelectorAll("[data-walk]")) b.hidden = driving;
      if (driving && run.classList.contains("down")) {
        run.classList.remove("down");
        send("keyup", "ShiftLeft");
      }
    },
    reset() {
      pad.x = pad.y = 0;
      fingers.clear();
      stick.hidden = true;
    },
    dispose() {
      signal.abort();
      layer.remove();
    },
  };
}
