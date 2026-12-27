# Learning path visuals

Art direction for the lesson explainers ("See it" and "Try it" beats). Adapted from a style spec and two concept images the project owner supplied (December 2026). The concept images are style references only. Every model is built in code, original, and carries no real brand. One reference image shows a recognisable production hatchback; never copy its body shape.

## Style: clean workshop cutaway

A museum cutaway lit for a studio photo. Silhouettes are mechanically accurate (cast ribbing, real piston rings, offset crank with counterweights, poppet valves with springs). Micro-noise (bolts, grime, hose weave) is left out so shapes read at about 366 px wide (the scene pane on a 667×375 phone).

- Background: light studio gradient (`#e8eef3` to `#c9d6e2`) with a soft contact shadow. Dark parts and glows read better on dim Chromebook screens than on a dark garage.
- Materials: cut faces light satin (`#cfd5db`), cast surfaces darker aluminium (`#8f99a4`), machined steel bright and reflective, rubber matte. Metal reflections come from a generated `RoomEnvironment` (no downloaded HDRI).
- Highlight: a soft gold emissive tint on the part being taught. No pulsing neon.
- Labels: dark pill (`#182028` at 88%), white 12 px text, 1.5 px leader line with a dot on the part. Labels stack per side and never overlap. At most four at once.
- Motion: camera moves ease over 750 ms. Explainer loops run at 12–150 rpm visual speed (real idle strobes on 60 Hz screens). Reduced motion slows auto-running loops and stops the idle camera drift.

## Visual language (the same in every lesson)

| Thing | Colour | Shown as |
|---|---|---|
| Air | `#38bdf8` | round blue dots |
| Dirt | `#8c7a6b` | grey-brown flecks (filters lesson, planned) |
| Fuel | `#f59e0b` | smaller amber dots, appear after the injector |
| Air-fuel mix | `#b9d472` | dots turn seafoam-gold during compression |
| Spark | `#00f5ff` | cyan bolt and flash at the plug tip |
| Fire | `#ff5400` to `#fff3b0` | glowing volume filling the gas space, orange light on nearby metal |
| Exhaust | `#64748b` | charcoal dots pushed out of the exhaust port |
| Force / torque | `#facc15` | gold straight arrow on the piston, curved arrow on the crank, gold trails |
| Pressure | `#ff4d6d` | reserved (not yet drawn) |

## Status

| Lesson | Scene | Visual |
|---|---|---|
| fire-push | `cylinder` | 3D cutaway (`cutaway.js`): sealed fire drives a full power stroke; open top lifts the head and the gas escapes upward |
| push-spin | `crank` | 3D cutaway: drag the piston or use the slider; gold push and spin arrows, circular pin trail |
| four-strokes | `strokes` | 3D cutaway: valves open from `cycle()`, gas particles flow in and out, stroke badge and progress |
| four-needs | `needs` | 3D cutaway: each missing need shows its own failure (no air, no fuel, no spark, ring leak with shaky running) |
| car-jobs | `car` | 3D see-through car (`carscene.js`). The hook opens on the real painted S1 and fades it to glass; each line flies to one system: engine rumbling, gold power along the drivetrain, wheels braking (tyres go clear so the caliper shows), front wheels steering, cyan current from the battery with the lights on |
| power-flow | `flow` | 3D drivetrain: gold arrows from crank to clutch, gearbox, axles and wheels; engine and wheel speed meters; pressing the clutch backs the pressure plate off and the arrows stop at the clutch. The gearbox case turns to glass so the disc shows |
| bay-rules | `bay` | 3D open bay, hood up: engine and cooling glow red when hot, pressure rings pulse at the radiator cap, the fan spins (also with the engine off), steam bursts from a hot cap; status chips for engine, key, coolant and fan |
| air-paths | `filters` | 3D two air paths: blue air with brown dirt that stops at each filter, the engine path to the intake, the cabin path through the cabin filter to the vents. Clogging browns the filter and thins its stream only |

`carscene.js` reuses the real S1 model (`vehicle.js` + `engine.js`), so the car a learner studies is the car they later repair. Static parts are merged into one mesh per colour; engine internals (hidden inside the casings, and covered by the cutaway lessons) are left out. `studio.js` is the shared studio: lights, backdrop, eased camera, overlay labels, adaptive resolution, and the cheap unlit ghost shader for the glass body.

`cutaway.js` is rendering only. Piston, rod, crank and valve positions come from `cycle()` in `sim.mjs`, so the explainer moves exactly like the simulated engine. If WebGL is unavailable, the old SVG drawing is shown with the same controls.

## Budget and checks

The cutaway is roughly 30k triangles, one instanced mesh for all 110 particles, no shadow maps and no post-processing. The pixel ratio is capped at 2. **Not yet measured on a Chromebook or phone**; only headless Chromium (SwiftShader) has run it.

The car scene is heavier: about 122k–135k triangles and 60–80 draw calls (183k for the first seconds of car-jobs while the painted body fades). In SwiftShader at 844×390 it ran about 10–17 fps against about 50 fps for the cutaway, and it is limited by pixels shaded rather than triangles (a larger window is slower). So `studio.js` lowers the render resolution in steps when frames average over 25 ms, down to half. SwiftShader is a CPU renderer, so these numbers say little about a real GPU; **measure the car lessons on a school Chromebook before building more on this scene**. `scripts/autolab-lesson-shot.mjs` prints fps, draw calls and triangles for any beat (`FIXEDRES=0` lets the adaptive resolution act).

- `node scripts/autolab-lesson-shot.mjs <url> <lessonId> <hook|see|play> [line] [out.png] [WxH]` jumps straight to a beat and screenshots it. `ACT='tap|Light the fire;wait|700'` performs actions first. `DPR=2` for phone-quality captures.
- `scripts/autolab-path-e2e.mjs` waits for the 3D view in all four cutaway lessons and drags the piston by hand in push-spin.
