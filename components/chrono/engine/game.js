import { T } from "./art";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { garage } from "../environments/garage";
import { meridian } from "../vehicles/meridian";
import { fieldCoil } from "../vehicles/field-coil";
import { person } from "../characters/people";
import { drive, walk, body, mph } from "../physics/motion";
import { sites, destinations } from "../data/atlas";
import { panels } from "../ui/panels";
import { radio } from "../audio/radio";
import { openBook, fresh } from "../missions/fieldbook";
import { touchControls, isTouchDevice } from "./touch";

export function start(root) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  root.innerHTML =
    '<div class="hud" hidden></div><canvas class="radar" width="144" height="144" hidden></canvas><div class="meter" hidden></div><div class="prompt" hidden></div><div class="title"></div><div class="flash"></div><section>Opening field notebook…</section>';
  root.prepend(renderer.domElement);
  renderer.domElement.className = "viewport";
  const $ = (q) => root.querySelector(q),
    panel = $("section"),
    hud = $(".hud"),
    meter = $(".meter"),
    prompt = $(".prompt"),
    title = $(".title"),
    radar = $(".radar"),
    flash = $(".flash");
  const signal = new AbortController(),
    listen = (node, event, fn) =>
      node.addEventListener(event, fn, { signal: signal.signal });
  const sound = radio(),
    prefs = {
      quality: 1,
      reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
    };
  const touchFirst = isTouchDevice();
  // Phones and tablets start on Low (no post-processing, small shadow map); players can raise it in Settings.
  if (touchFirst) prefs.quality = 0;
  try {
    const p = JSON.parse(localStorage.getItem("chrono:settings"));
    if (p) {
      Object.assign(prefs, p.prefs);
      Object.assign(sound.level, p.volume);
    }
  } catch {}
  // ?quality=low|medium|high|ultra forces a tier for testing and is never saved; ?perf=1 opens the perf overlay.
  const query = new URLSearchParams(location.search),
    forced = ["low", "medium", "high", "ultra"].indexOf(query.get("quality") || "");
  if (forced >= 0) prefs.quality = forced;
  const perf = document.createElement("pre");
  perf.className = "perf";
  perf.hidden = query.get("perf") !== "1";
  root.append(perf);
  let perfFps = 60,
    perfMs = 16.7,
    perfNext = 0,
    shot = null,
    held = null,
    pinned = 0;
  renderer.info.autoReset = false;
  // Render scale per tier (CSS pixels x this). Touch screens are small and dense, so they keep at least 1:1.
  const RATIOS = touchFirst ? [1, 1.2, 1.5, 2] : [0.7, 0.9, 1.2, 1.6];
  let touch = null;
  const keys = new Set(),
    camera = new T.PerspectiveCamera(48, 1, 0.07, 600),
    look = new T.Vector3(),
    offset = new T.Vector3(),
    target = new T.Vector3();
  const lab = garage(prefs.quality),
    car = meridian(),
    player = person(1, true),
    home = body(),
    walker = body();
  const coil = fieldCoil(car.root);
  let world = lab,
    city,
    book,
    state = fresh(),
    active = false,
    paused = true,
    alive = true,
    driving = true,
    lights = true,
    cam = 0,
    angle = 0,
    tilt = 0.25;
  let elapsed = 0,
    post,
    transit = 0,
    loading = false,
    time = 0,
    previous = 0,
    accum = 0,
    stepClock = 0,
    nextHud = 0,
    noticeEnd = 0,
    ratio = 1,
    avg = 0.02,
    sessionReady = false;
  const pmrem = new T.PMREMGenerator(renderer),
    studio = new RoomEnvironment(),
    env = pmrem.fromScene(studio, 0.04);
  studio.dispose();
  pmrem.dispose();
  const portal = new T.Group(),
    ringGeometry = new T.TorusGeometry(4, 0.055, 8, 80);
  for (let i = 0; i < 14; i++) {
    const m = new T.MeshBasicMaterial({
      color: i % 3 ? 0x9cece1 : 0xffbc74,
      transparent: true,
      opacity: 0.8,
    });
    const r = new T.Mesh(ringGeometry, m);
    r.position.z = -i * 2.2;
    portal.add(r);
  }
  const guide = new T.Group(),
    marker = new T.Mesh(
      new T.OctahedronGeometry(0.3),
      new T.MeshBasicMaterial({ color: 0xf3ba71, wireframe: true }),
    );
  guide.add(marker);
  function selectWorld(w) {
    world = w;
    w.scene.environment = w.environment || env.texture;
    w.scene.add(car.root, player.root, portal, guide);
    portal.visible = guide.visible = false;
    quality(prefs.quality, false);
  }
  function quality(q, persist = true) {
    prefs.quality = Math.max(0, Math.min(3, q));
    ratio = RATIOS[prefs.quality];
    renderer.shadowMap.enabled = q > 0;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const light = world.scene.children.find((n) => n.isDirectionalLight);
    if (light) {
      light.shadow.mapSize.setScalar([256, 1024, 2048, 4096][q]);
      light.shadow.map?.dispose();
      light.shadow.map = null;
    }
    if (q < 2 || (post && post.tier !== q)) {
      post?.dispose();
      post = undefined;
    }
    if (q >= 2 && !post)
      import("../optimization/finish")
        .then(({ finish }) => {
          if (alive && prefs.quality === q && !post) {
            post = finish(renderer, camera, q);
            resize();
          }
        })
        .catch(() => {});
    resize();
    if (persist && forced < 0) persistPrefs();
  }
  function resize() {
    const w = root.clientWidth,
      h = root.clientHeight;
    camera.aspect = w / h;
    // Portrait phones see a narrow slice; widen the lens so the road and the person ahead stay in view.
    camera.fov = w / h < 1 ? 66 : 48;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
    renderer.setSize(w, h, false);
    post?.resize(w, h, renderer.getPixelRatio());
  }
  function persistPrefs() {
    try {
      localStorage.setItem(
        "chrono:settings",
        JSON.stringify({ prefs, volume: sound.level }),
      );
    } catch {}
  }
  function notify(msg) {
    title.textContent = msg;
    noticeEnd = time + 3;
  }
  function freeze() {
    paused = true;
    keys.clear();
    hud.hidden = meter.hidden = radar.hidden = prompt.hidden = true;
    touch?.update("", driving, false);
    touch?.reset();
  }
  function close() {
    paused = false;
    panel.hidden = true;
    renderer.domElement.tabIndex = -1;
    renderer.domElement.focus({ preventScroll: true });
    keys.clear();
    nextHud = 0;
  }
  function save() {
    if (active) {
      state.checkpoint = {
        x: home.x,
        z: home.z,
        yaw: home.yaw,
        walking: !driving,
        px: walker.x,
        pz: walker.z,
        angle,
      };
      book?.write(state);
    }
  }
  function reset() {
    Object.assign(home, body(0, world === lab ? 4 : 54));
    angle = 0;
    if (!driving) {
      Object.assign(walker, body(2.3, home.z));
    }
  }
  async function cityWorld() {
    if (!city) {
      const { lakeCity } = await destinations[1500]();
      if (!alive) return;
      const built = await lakeCity(prefs.quality, renderer);
      if (!alive) return;
      city = built;
    }
    selectWorld(city);
  }
  async function enter(s) {
    if (loading) return;
    loading = true;
    try {
      sound.wake();
      state = s;
      if (state.world === "city") await cityWorld();
      else selectWorld(lab);
      if (!alive) return;
      active = true;
      driving = true;
      reset();
      const cp = s.checkpoint;
      if (cp && world.ground(cp.x, cp.z, 1.35) !== null) {
        Object.assign(home, { x: cp.x, z: cp.z, yaw: cp.yaw });
        if (cp.walking && world.ground(cp.px, cp.pz, 0.3) !== null) {
          driving = false;
          Object.assign(walker, body(cp.px, cp.pz));
          angle = cp.angle;
        }
      }
      save();
      close();
      if (world === lab && !s.armed) ui.atlas();
      else
        notify(
          world === lab ? "Test straight · " + goHint() : "Tenochtitlan · 1500 CE",
        );
    } catch {
      notify("World loading failed. Retry from the menu.");
      ui.menu(!!book?.saved);
    } finally {
      loading = false;
    }
  }
  const nearest = () =>
    sites.reduce((best, s) =>
      Math.hypot(walker.x - s.x, walker.z - s.z) <
      Math.hypot(walker.x - best.x, walker.z - best.z)
        ? s
        : best,
    );
  function drawMap(canvas, full) {
    const ctx = canvas.getContext("2d"),
      w = canvas.width,
      p = driving ? home : walker;
    ctx.fillStyle = "#375657";
    ctx.fillRect(0, 0, w, w);
    const scale = full ? w / 230 : w / 105,
      ox = w / 2 - (full ? 0 : p.x) * scale,
      oy = w / 2 - (full ? 18 : p.z) * scale;
    const rect = (x, z, width, depth) =>
      ctx.fillRect(
        ox + (x - width / 2) * scale,
        oy + (z - depth / 2) * scale,
        width * scale,
        depth * scale,
      );
    ctx.fillStyle = "#b7af91";
    if (world === lab) rect(0, -175, 14, 390);
    else {
      rect(0, 70, 15, 150);
      rect(0, -26, 22, 94);
      rect(0, -74, 94, 51);
      for (const z of [11, -24]) {
        rect(0, z, 112, 10);
        for (const s of [-1, 1]) rect(s * 33, z, 40, 29);
      }
    }
    if (world !== lab)
      for (const s of sites) {
        ctx.fillStyle = state.evidence.includes(s.id) ? "#49664f" : "#a04b2e";
        ctx.beginPath();
        ctx.arc(ox + s.x * scale, oy + s.z * scale, full ? 4 : 3, 0, 7);
        ctx.fill();
        if (full) {
          ctx.font = "11px sans-serif";
          ctx.fillStyle = "#1a292c";
          ctx.fillText(s.place, ox + s.x * scale - 12, oy + s.z * scale - 7);
        }
      }
    ctx.fillStyle = "#c5fdff";
    ctx.save();
    ctx.translate(ox + p.x * scale, oy + p.z * scale);
    ctx.rotate(-p.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.fill();
    ctx.restore();
  }
  function quit() {
    save();
    book.saved = structuredClone(state);
    active = false;
    driving = true;
    selectWorld(lab);
    reset();
    ui.menu(true);
    title.textContent = "";
  }
  const ui = panels(panel, {
    freeze,
    close,
    back: () => (active ? close() : ui.menu(!!book?.saved)),
    newJourney: () => enter(fresh()),
    resumeSave: () => enter(structuredClone(book.saved)),
    arm: () => {
      if (!active) {
        const s = book?.saved ? structuredClone(book.saved) : fresh();
        s.armed = true;
        enter(s);
      } else {
        state.armed = true;
        save();
        close();
        notify(
          world === lab
            ? "Coordinates set · " + goHint()
            : "Coordinates set · 1500 CE",
        );
      }
    },
    prefs,
    quality,
    touch: () => !!touch,
    persistPrefs,
    sound,
    state: () => state,
    save,
    notify,
    quit,
    drawMap,
    discover: (s) => {
      if (!state.evidence.includes(s.id)) state.evidence.push(s.id);
      save();
      sound.cue(300, 610, 0.24, "dialogue");
      notify("Recorded · " + s.object);
    },
  });
  function interact() {
    if (driving) {
      if (mph(home.speed) > 4) {
        notify("Stop to open the door");
        return;
      }
      let exit;
      for (const side of [-1, 1]) {
        const x = home.x + side * 2 * Math.cos(home.yaw),
          z = home.z - side * 2 * Math.sin(home.yaw);
        if (world.ground(x, z, 0.3) !== null) {
          exit = body(x, z);
          break;
        }
      }
      if (exit) {
        Object.assign(walker, exit);
        home.speed = home.vx = home.vz = 0;
        angle = home.yaw;
        driving = false;
        save();
      }
      return;
    }
    if (
      world === city &&
      !(
        state.evidence.length === 5 &&
        Math.hypot(home.x - walker.x, home.z - walker.z) < 4
      )
    ) {
      const s = nearest();
      if (Math.hypot(walker.x - s.x, walker.z - s.z) < 3.5) {
        sound.cue(180, 260, 0.12, "dialogue");
        ui.talk(s);
        return;
      }
    }
    if (Math.hypot(home.x - walker.x, home.z - walker.z) < 4) {
      driving = true;
      if (state.evidence.length === 5 && !state.returned) {
        state.returned = true;
        save();
        ui.journal();
      }
    }
  }
  listen(window, "keydown", (e) => {
    if (e.target.matches("input,textarea,select") && e.code !== "Escape")
      return;
    if (e.code === "KeyP" && !e.repeat) perf.hidden = !perf.hidden;
    if (!active || loading || transit) return;
    if (paused) {
      if (e.code === "Escape") {
        e.preventDefault();
        close();
      }
      return;
    }
    if (
      ["Tab", "Space", "KeyW", "KeyS", "KeyA", "KeyD", "Escape"].includes(
        e.code,
      )
    )
      e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    switch (e.code) {
      case "Escape":
        ui.pause();
        break;
      case "KeyE":
        interact();
        break;
      case "KeyR":
        reset();
        break;
      case "KeyF":
        lights = !lights;
        break;
      case "KeyC":
        cam = (cam + 1) % 3;
        break;
      case "KeyT":
        ui.atlas();
        break;
      case "Tab":
        ui.journal();
        break;
      case "KeyM":
        ui.map();
        break;
    }
  });
  listen(window, "keyup", (e) => keys.delete(e.code));
  listen(window, "blur", () => {
    keys.clear();
    if (active && !paused && !transit && !loading) ui.pause();
  });
  listen(window, "resize", resize);
  listen(renderer.domElement, "pointermove", (e) => {
    if (e.pointerType === "mouse" && !paused && !driving) {
      angle -= e.movementX * 0.006;
      tilt = T.MathUtils.clamp(tilt + e.movementY * 0.003, -0.12, 0.85);
    }
  });
  const lookBy = (dx, dy) => {
    if (paused || driving) return;
    angle -= dx * 0.008;
    tilt = T.MathUtils.clamp(tilt + dy * 0.004, -0.12, 0.85);
  };
  if (touchFirst) touch = touchControls(root, renderer.domElement, { look: lookBy });
  // Hybrid laptops: switch the touch layer on the first time a finger is used.
  listen(renderer.domElement, "pointerdown", (e) => {
    if (!touch && e.pointerType === "touch") touch = touchControls(root, renderer.domElement, { look: lookBy });
  });
  const goHint = () => (touch ? "push the stick forward" : "hold W");
  function hudUpdate() {
    hud.hidden = meter.hidden = radar.hidden = false;
    const speed = Math.round(mph(home.speed)),
      s = world === city ? nearest() : null;
    const next = sites.find((s) => !state.evidence.includes(s.id)),
      p = driving ? home : walker;
    hud.innerHTML =
      world === lab
        ? "<small>Proving ground · 1986</small><br>" +
          (state.armed
            ? "Reach 90 MPH on the test straight"
            : "T · Set destination")
        : "<small>The city on the lake · " +
          state.evidence.length +
          "/5</small><br>" +
          (next
            ? next.place +
              " · " +
              Math.round(Math.hypot(p.x - next.x, p.z - next.z)) +
              " m"
            : state.complete
              ? "Field investigation complete"
              : "Return to the time machine");
    meter.innerHTML = driving
      ? "<small>" +
        (world === lab ? "1986" : "1500") +
        " → 1500 CE</small><br><b>" +
        speed +
        "</b> MPH<br>" +
        (home.speed < 0 ? "R" : "D" + Math.min(5, 1 + Math.floor(speed / 22))) +
        " · FIELD " +
        Math.min(100, Math.round((speed / 90) * 100)) +
        "%"
      : "<small>Field compass</small><br>" +
        ["N", "E", "S", "W"][
          ((Math.round(-angle / (Math.PI / 2)) % 4) + 4) % 4
        ] +
        (touch ? "" : " · TAB Journal");
    let hint = driving
      ? speed < 4
        ? "E · Exit vehicle"
        : "S · Brake"
      : s && Math.hypot(p.x - s.x, p.z - s.z) < 3.5
        ? "E · Speak to " + s.name
        : Math.hypot(p.x - home.x, p.z - home.z) < 4
          ? "E · Enter vehicle"
          : "WASD · Walk　Shift · Run　M · Map";
    // On touch, "E · …" becomes the label of the action button and keyboard-only hints are dropped.
    const action = hint.startsWith("E · ") ? hint.slice(4) : "";
    touch?.update(action, driving, true);
    prompt.textContent = touch ? (action ? "" : driving ? "" : "Left: move · Right: look") : hint;
    prompt.hidden = !prompt.textContent;
    drawMap(radar, false);
    guide.visible = !!(next && world === city);
    if (guide.visible)
      guide.position.set(next.x, 2.5 + 0.12 * Math.sin(time * 2), next.z);
  }
  async function cross() {
    loading = true;
    try {
      await cityWorld();
      if (!alive) return;
      state.world = "city";
      driving = true;
      reset();
      home.z = 106;
      home.speed = 7;
      home.vz = -7;
      save();
      flash.style.opacity = prefs.reduced ? 0 : 0.65;
      notify("TENOCHTITLAN · 1500 CE");
    } catch {
      reset();
      notify("Coordinates interrupted · accelerate to retry");
    } finally {
      transit = 0;
      loading = false;
    }
  }
  function tick(dt) {
    elapsed += dt;
    // Advance the fixed-step simulation independently of rendering.
    const speed = mph(home.speed);
    if (transit) {
      transit += dt;
      if (transit > 1.6 && !loading) void cross();
      return;
    }
    if (driving) {
      drive(home, keys, dt, world.ground, touch?.pad);
      if (
        world === lab &&
        state.armed &&
        speed >= 90 &&
        home.z < -35 &&
        Math.abs(home.x) < 5 &&
        Math.cos(home.yaw) > 0.9
      ) {
        transit = 0.01;
        sound.cue(65, 1500, 1.5);
      }
    } else {
      walk(walker, keys, angle, dt, world.ground, touch?.pad);
      stepClock += walker.speed * dt * 2.2;
    }
  }
  function frame(ms) {
    if (!alive) return;
    const real = previous ? (ms - previous) / 1000 : 1 / 60,
      dt = Math.min(0.11, real);
    previous = ms;
    time += dt;
    renderer.info.reset();
    if (!paused && !loading) {
      accum += dt;
      while (accum >= 1 / 60) {
        tick(1 / 60);
        accum -= 1 / 60;
      }
    }
    world.update(held ?? (active ? elapsed : time));
    car.update(
      home,
      dt,
      !driving,
      lights,
      keys.has("KeyS"),
      world === lab ? 1986 : 1500,
    );
    player.root.visible = !driving;
    player.root.position.set(walker.x, walker.y, walker.z);
    player.root.rotation.y = walker.yaw;
    player.animate(stepClock, walker.speed);
    world.follow?.(shot ? shot.t.x : (driving ? home : walker).x, shot ? shot.t.z : (driving ? home : walker).z);
    const cinematic = !active;
    const p = driving ? home : walker,
      yaw = driving ? home.yaw : angle;
    if (time >= nextHud) {
      hud.dataset.x = p.x.toFixed(2);
      hud.dataset.z = p.z.toFixed(2);
    }
    target.set(p.x, p.y + (driving ? 0.9 : 1.25), p.z);
    if (active && driving && cam === 0) {
      target.x -= Math.sin(yaw) * 4;
      target.z -= Math.cos(yaw) * 4;
      target.y += 0.4;
    }
    if (cinematic) {
      offset.set(5.9 + Math.sin(time * 0.13) * 0.65, 1.65, -5.4);
      target.x = home.x + 1.4;
      target.z = home.z + 1.1;
      target.y = 0.65;
    } else if (driving && cam === 1) {
      offset.set(-0.39, 0.43, -0.26);
      target.add(
        new T.Vector3(0, 0, -22).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw),
      );
    } else if (driving && cam === 2) offset.set(6, 2, -5);
    else
      offset.set(
        0,
        driving ? 2 + Math.abs(home.speed) * 0.018 : 1 + tilt * 2,
        driving ? 6.6 + Math.abs(home.speed) * 0.065 : 4.1,
      );
    offset.applyAxisAngle(T.Object3D.DEFAULT_UP, yaw);
    offset.add(new T.Vector3(p.x, p.y + (driving ? 0.83 : 1.15), p.z));
    camera.position.lerp(
      offset,
      cinematic || (cam === 1 && driving) ? 1 : 1 - Math.exp(-dt * 8),
    );
    look.lerp(target, 1 - Math.exp(-dt * 13));
    camera.lookAt(look);
    if (shot) {
      camera.position.copy(shot.p);
      camera.lookAt(shot.t);
    }
    coil(
      active && world === lab && state.armed ? mph(home.speed) : 0,
      dt,
      prefs.reduced,
    );
    const charging =
      active && world === lab && state.armed && mph(home.speed) > 75;
    portal.visible = charging || transit > 0;
    if (portal.visible) {
      portal.position.set(home.x, 2.4, home.z - (transit ? 5 : 27));
      portal.children.forEach((r, i) => {
        r.scale.setScalar(
          (transit ? 1.2 : 0.3) + i * 0.05 + 0.1 * Math.sin(time * 8 - i),
        );
        r.material.opacity = transit ? 0.82 : 0.32;
      });
      if (!prefs.reduced && mph(home.speed) > 85)
        camera.position.y += 0.028 * Math.sin(time * 43);
    }
    flash.style.opacity = String(
      Math.max(0, Number(flash.style.opacity) - dt * 1.6),
    );
    if (time > noticeEnd) title.textContent = "";
    if (active && !paused && time >= nextHud) {
      if (Math.floor(time / 5) !== Math.floor((time - 0.15) / 5)) save();
      hudUpdate();
      nextHud = time + 0.15;
    }
    marker.rotation.y = time;
    sound.update(
      home.speed,
      active && driving && !paused,
      time,
      world === city,
      p,
      keys.has("Space"),
      active && !driving && !paused,
    );
    if (sessionReady && active && !paused) {
      avg = 0.95 * avg + 0.05 * real;
      if (!pinned && avg > 0.046 && ratio > 0.55) {
        ratio = Math.max(0.5, ratio - 0.015);
        resize();
      }
    }
    if (post) post.render(world.scene);
    else renderer.render(world.scene, camera);
    perfFps += (1 / Math.max(real, 1e-3) - perfFps) * 0.05;
    perfMs += (real * 1000 - perfMs) * 0.05;
    if (!perf.hidden && time >= perfNext) {
      perfNext = time + 0.25;
      const s = stats();
      perf.textContent =
        `${s.fps} fps  ${s.ms} ms\n` +
        `draws ${s.calls}  tris ${(s.triangles / 1000).toFixed(0)}k\n` +
        `geo ${s.geometries}  tex ${s.textures}  prog ${s.programs}\n` +
        `${s.width}x${s.height} @${s.pixelRatio}  ${s.tier}${forced >= 0 ? " (url)" : ""}`;
    }
  }
  function stats() {
    const i = renderer.info,
      size = renderer.getDrawingBufferSize(new T.Vector2());
    return {
      fps: Math.round(perfFps),
      ms: perfMs.toFixed(1),
      calls: i.render.calls,
      triangles: i.render.triangles,
      geometries: i.memory.geometries,
      textures: i.memory.textures,
      programs: i.programs?.length ?? 0,
      width: size.x,
      height: size.y,
      pixelRatio: +renderer.getPixelRatio().toFixed(2),
      tier: ["low", "medium", "high", "ultra"][prefs.quality],
    };
  }
  // Dev and test only (removed from production builds): fixed camera spots for before/after screenshots.
  if (process.env.NODE_ENV !== "production")
    window.__chrono = {
      city: () => enter({ ...fresh(), world: "city", armed: true }),
      garage: () => enter({ ...fresh(), armed: true }),
      view: (p, t) =>
        (shot = p ? { p: new T.Vector3(...p), t: new T.Vector3(...t) } : null),
      hold: (t) => (held = t),
      res: (r) => {
        pinned = r;
        ratio = r || RATIOS[prefs.quality];
        resize();
      },
      quality: (q) => quality(q, false),
      ui: (on) => root.classList.toggle("shot", !on),
      stats,
      // Triangle budget by mesh (geometry tris x instances), heaviest first.
      census: () => {
        const rows = [];
        world.scene.traverse((n) => {
          if (!n.isMesh) return;
          const g = n.geometry,
            tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
          rows.push([n.name || g.type, tris, n.count ?? 1, tris * (n.count ?? 1), n.castShadow]);
        });
        return rows.sort((a, b) => b[3] - a[3]).slice(0, 25);
      },
    };
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  selectWorld(lab);
  reset();
  renderer.setAnimationLoop(frame);
  openBook().then((b) => {
    if (!alive) return;
    book = b;
    sessionReady = true;
    ui.menu(!!b.saved);
  });
  listen(renderer.domElement, "webglcontextlost", (e) => {
    e.preventDefault();
    save();
    freeze();
    panel.hidden = false;
    panel.innerHTML =
      '<h2>Graphics interrupted</h2><a href="/chrono">Reload checkpoint</a>';
    renderer.setAnimationLoop(null);
  });
  return () => {
    alive = false;
    signal.abort();
    touch?.dispose();
    renderer.setAnimationLoop(null);
    sound.dispose();
    env.dispose();
    const disposed = new Set();
    for (const w of [lab, city])
      w?.scene.traverse((n) => {
        for (const obj of [
          n.geometry,
          n.material?.map,
          n.material,
          n.shadow?.map,
        ])
          if (obj && !disposed.has(obj)) {
            disposed.add(obj);
            obj.dispose();
          }
      });
    post?.dispose();
    renderer.dispose();
    root.replaceChildren();
    if (window.__chrono) delete window.__chrono;
  };
}
