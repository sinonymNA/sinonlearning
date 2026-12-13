# CHRONO visual overhaul plan

Goal from the owner: "a huge AAA visual overhaul, as good as GTA VI". This plan is the honest route to the best-looking version of CHRONO that a browser can run. Read section 1 before anything else.

## 1. What is and is not achievable

- **GTA VI itself is not reachable.** It is a ~2,000-person, multi-year, $1B-class native-engine game running on console GPUs with offline-baked and hardware ray-traced lighting, motion-captured animation and hand-sculpted assets. A browser game (three.js on WebGL 2, shipped to school Chromebooks and phones, built by one owner plus an AI assistant) cannot match it, and promising that would waste the effort.
- **What is reachable:** a jump from "boxes and cylinders with flat colour" (today) to a *stylised-realistic, early-console-generation look*: believable light, real PBR textures, real 3D models, skinned and animated people, reflective water, wind-blown plants, atmosphere and film-style post-processing. Think "polished PS4-era indie/exploration game in a tab". That is a very large visible improvement and is the target.
- **The real constraint is the audience.** CHRONO sits in a school site. Many students will be on integrated-GPU Chromebooks. Every phase below ships behind **quality tiers (Low / Medium / High / Ultra)** with an automatic frame-time governor. "Ultra" is the screenshot tier; "Low" must still hold 30 fps on a weak laptop.

## 2. Where CHRONO is today (from `feature/chrono-lake-city`, commit 26f23bb)

- three.js 0.180, hand-written engine in `components/chrono/engine/game.js` (~20 KB).
- Every object is a box / cylinder / sphere (`engine/art.js`) with `MeshStandardMaterial` and a 128 px canvas "grain". Cars, people, market stalls, houses and the pyramid are primitives (`vehicles/meridian.js`, `characters/people.js`, `historical-worlds/lake-city.js`).
- No post-processing, no HDR environment (uses `RoomEnvironment`), no skinned animation, no texture assets, no glTF loading, no LODs beyond a small crowd helper (`optimization/crowd.js`).
- Screenshots in `docs/chrono/` show the gap: flat-lit blocky world, rigid dummy people, cartoon sky.
- Playable slice: Tenochtitlan 1500 CE only. Game logic, saves, dialogue and the fieldbook mission are good and must NOT be broken by the art work.

## 3. Hard rules for the whole project

1. **Gameplay and history stay intact.** `npm run arcade:test`, `node scripts/chrono-e2e.mjs`, saves and the fieldbook must pass after every phase.
2. **Licences.** Only CC0 or CC-BY (with a credit entry) assets. Never rip or imitate a commercial game's assets, characters or logos. Keep `public/chrono/CREDITS.md` with name, author, URL, licence for every asset. No asset without a recorded licence.
3. **Historical care.** Buildings, clothing, boats and food must match the period and the `CHRONO.md` interpretation notes (Tenochtitlan, 1500 CE; fictional research vehicle and fictional named characters). Prefer correct and plain over impressive and wrong. Get a teacher/historian read before release.
4. **Privacy.** No student data to any external service. Any AI-3D or image-generation service is used by the owner offline to make assets, never at runtime.
5. **Performance budget (per frame, "Medium" tier):** ≤ 1,500 draw calls, ≤ 1.5 M triangles on screen, ≤ 350 MB GPU memory, JS frame work ≤ 6 ms. Hit 60 fps on a mid laptop iGPU at Medium, 30 fps on Low.
6. **Honesty about verification.** The sandbox has no real GPU (software rendering). I can verify that scenes load, render, screenshot and don't error; I CANNOT measure real fps or visual quality on a student device. Every phase needs the owner to test on at least one Chromebook, one phone and one gaming-class machine and send numbers from the built-in perf overlay (Phase 0).

## 4. Decisions needed from the owner (before Phase 2)

1. **Device floor:** is a school Chromebook a supported target? (Recommended: yes, Low tier.)
2. **Look:** "stylised-realistic" (recommended; forgiving, ages well, fits history lessons) vs "photoreal attempt" (much more asset work, much worse on weak devices).
3. **Asset sourcing budget:** free CC0/CC-BY only (recommended start), or also paid asset packs / an AI 3D tool subscription (owner buys and exports; licence terms must allow games).
4. **Network access:** the sandbox blocks unlisted hosts. To fetch assets here, the environment network allowlist must include the asset hosts chosen in Phase 2 (for example Poly Haven, ambientCG, Quaternius, Kenney). Otherwise the owner downloads and commits the files. Do not probe hosts; ask for the allowlist or the files.
5. **Scope of world:** polish Tenochtitlan 1500 CE to a hero standard first (recommended) before touching the other 30 coordinates.

## 5. Phases (in order; each ends in a verified commit)

### Phase 0: Baseline, budgets, tools (1 session)
- Merge `feature/chrono-lake-city` into the working branch (it contains one commit authored outside this branch; review it first).
- Add an **in-game perf overlay** (fps, frame ms, draw calls, triangles, texture memory via `renderer.info`), toggled with a key, plus a **fixed camera benchmark path** that logs average and 1%-low fps. This is how the owner reports numbers back.
- Add `?quality=low|medium|high|ultra` and an **auto governor** (drops resolution scale and shadow quality when frame time exceeds budget; never drops below Low).
- Capture baseline screenshots at fixed camera spots (garage, causeway, market, plaza, dusk) at 1280x720 to compare every phase against (`scripts/chrono-shots.mjs`).
- Asset pipeline: glTF loading (`GLTFLoader` + `MeshoptDecoder` + `DRACOLoader` + `KTX2Loader`), a `public/chrono/models` and `/textures` layout, a build-time script to compress (gltf-transform: dedupe, meshopt, KTX2/BasisU textures) and a size budget check.
- *Acceptance:* overlay and benchmark work, shots saved, loader renders a test glTF, tests green.

### Phase 1: Light, atmosphere, post-processing (2 sessions) — biggest visual gain per hour
- Colour pipeline: `ACESFilmic` or AgX tone mapping, sRGB output, correct exposure.
- Real HDR sky/IBL (Poly Haven HDRI, CC0, compressed) replacing `RoomEnvironment`; sun + sky consistent with time of day (dawn/noon/golden/dusk presets for the story beats).
- Shadows: cascaded shadow maps for the sun (CSM) with soft PCF/VSM, contact shadows under characters and car; shadow quality by tier.
- Post stack (pmndrs `postprocessing`): **GTAO/SSAO**, subtle **bloom**, **SMAA or TAA**, colour grading LUT, mild vignette and film grain, light **depth of field** in dialogue close-ups, **motion blur** only on High+ while driving.
- Atmosphere: height fog with aerial perspective, lake haze, volumetric-style god rays (cheap screen-space), drifting dust and pollen particles.
- *Acceptance:* same geometry looks dramatically better (before/after shots); Low tier skips the heavy passes; fps overlay shows budget met on the owner's test devices.

### Phase 2: Materials and textures (2 sessions)
- Replace procedural grain with tiling **PBR sets** (albedo, normal, roughness, AO): packed stone paving, plaster, adobe, wood, woven fibre, reed/thatch, water-stained stone, skin, cloth. CC0 from Poly Haven / ambientCG.
- Triplanar/blended terrain and ground materials; decals for cracks, mud, puddles, market-floor wear; vertex-colour variation so repeats are invisible.
- Ensure KTX2 compression and a mip/aniso policy per tier; texture memory under budget.
- *Acceptance:* no flat-coloured surface remains in the hero route (garage → causeway → market → plaza → temple).

### Phase 3: Hero vehicle and garage (2 sessions)
- Replace the primitive "Meridian" with a real glTF car: modelled or sourced body, separated wheels (steering/rolling), glass with proper transmission/reflection, emissive lights, interior hint, damage-free but dust/mud overlay.
- Rebuild the garage as a detailed sci-fi workshop interior (kit-bashed props, volumetric light shafts, reflective floor, screens).
- Suspension, tyre dust, headlight cones and cheap planar/SSR reflections on the road/water.
- Fictional vehicle only (no real car brand or lookalike logos).
- *Acceptance:* the first 30 seconds (garage, launch, arrival) look like a trailer; collision/physics tests unchanged.

### Phase 4: People and animation (3 sessions) — the hardest part
- Replace block people with **skinned glTF characters** (several body types and period-appropriate clothing variants). Sources: CC0 base meshes (Quaternius/Kenney style) re-skinned by the owner or a freelancer, or purchased packs; Mixamo-style retargeted animation (check its current licence terms before use) or CC0 animation libraries.
- Animation set: idle (varied), walk, run, turn, talk gestures, trade/hand-over, sit, work (weaving, grinding maize, paddling). Blend with an `AnimationMixer` state machine; head-look at the player; facial expression via blend shapes if the base mesh has them.
- Crowds: **instanced vertex-animation-texture** agents for the distance (hundreds), full skinned meshes only for the nearest ~20, LOD swap with cross-fade.
- Clothing accuracy review (tilmatli, huipil, maxtlatl, feathered regalia for elites) with a historian before shipping.
- *Acceptance:* player can talk to a villager whose face, clothes and gestures read as a person, not a dummy; crowd of 300 stays in budget on Medium.

### Phase 5: The world (4 sessions)
- **Architecture kit:** talud-tablero temple platform, Templo Mayor twin shrines, stepped pyramids, flat-roofed adobe houses with plastered walls, causeway with drawbridge gaps, canal walls, market stalls, shrines, walls and gates. Modelled as modular glTF pieces (kit-bashed, instanced), painted with period colours; trim sheets for detail; baked AO.
- **Chinampas and lake:** raised garden plots with crops and willows, canals with canoes and paddlers; **water shader** (animated normals, fresnel reflection, depth colour, shoreline foam, refraction), reeds and lily pads.
- **Terrain:** heightfield or sculpted mesh for the basin and surrounding volcanoes (distant, with atmospheric haze), LOD tiles, imposters for far mountains.
- **Vegetation:** instanced maize, agave, nopal, willows/ahuehuete trees with wind shader and alpha-to-coverage; grass cards on near ground at High+.
- **Props and set dressing:** pottery, baskets, textiles, fire pits, fish racks, produce piles, obsidian goods; each distinct, placed by artists' rules (clustering, wear, clutter) not random scatter.
- **Streaming/culling:** zone-based loading, frustum + occlusion culling, instancing, light budget (baked or cheap lights; max ~6 dynamic).
- *Acceptance:* the market, causeway and plaza are each screenshot-worthy; draw calls and triangles within budget at Medium.

### Phase 6: Effects, camera, audio, UI polish (2 sessions)
- Camera: FOV kick with speed, handheld sway on foot, head-bob off by default (accessibility), smooth collision-aware chase camera, cinematic framing for dialogue.
- FX: dust trails, water splash and wake, ripples, campfire smoke, torch flicker with real light cookies, ambient insects/birds, drifting canoe wakes; time-of-day transition between story beats.
- Audio: spatial 3D ambience (market chatter loops, water, wind, turkeys, distant drums), footstep surface sounds, engine/tyre layers, ducking for dialogue (CC0 or owner-recorded; none from commercial games).
- UI: restyle HUD and fieldbook to match the new fidelity (type, icons, subtle depth), keep it readable and accessible (contrast, reduced motion).
- *Acceptance:* a 60-second capture reads as a finished game; reduced-motion and mute options work.

### Phase 7: Performance, tiers, accessibility, QA, release (2 sessions)
- Tune each tier against the budget; texture/model LOD; on-demand loading with a real progress bar; first-load size target < 40 MB for Low, with caching.
- WebGPU: evaluate three's WebGPU renderer as an optional High/Ultra path only once Phases 1-5 are stable; keep WebGL 2 as the default and fallback.
- Accessibility: reduced motion, photosensitivity-safe flashes, subtitle/captions for all spoken lines, colour-blind-safe map markers, full keyboard play.
- Credits screen and `CREDITS.md`; licence audit script that fails the build if an asset is missing from it.
- Tests: update `chrono.test.mjs`, extend `chrono-e2e.mjs` (loads each tier, no console errors, fieldbook completes), add a screenshot-diff script for the fixed camera spots.
- *Acceptance:* owner device matrix report (Chromebook, phone, mid laptop, gaming PC) with fps numbers; no regressions; credits complete.

## 6. Rough effort and order

| Phase | Sessions | Visible payoff |
| --- | --- | --- |
| 0 Baseline and tools | 1 | none yet, but makes everything measurable |
| 1 Light and post | 2 | very large, fast |
| 2 Materials | 2 | large |
| 3 Vehicle and garage | 2 | large (first impression) |
| 4 People and animation | 3 | very large, highest risk |
| 5 World | 4 | very large, most assets |
| 6 FX, camera, audio, UI | 2 | polish |
| 7 Perf, tiers, QA | 2 | makes it shippable |

Total ~18 working sessions. Do Phase 0 then Phase 1 first and show before/after; they change the look the most for the least risk, and they tell us whether the target devices can afford the rest.

## 7. Biggest risks

- **Assets are the bottleneck, not code.** Good free Aztec-period models barely exist. Expect to kit-bash architecture and characters, and to need owner-supplied or purchased assets for people and key props.
- **Weak devices.** Ultra visuals will be invisible to students on low-end Chromebooks; the tier system is what keeps the game usable.
- **Download size and load time.** Heavy assets can make the page unusable on school Wi-Fi; compression and streaming are mandatory, not optional.
- **Historical accuracy drift.** Pretty, generic "ancient city" assets are easy to get wrong. Review before release.
- **Unverifiable here.** No real GPU in the sandbox; real performance and final look must be judged on the owner's devices.

## 8. Hand-off notes for the next model

- Working branch: `claude/classroom-arcade-build-pfy4tb` (push only there). The game currently lives on `origin/feature/chrono-lake-city`; merge it in first (Phase 0).
- Repo rules are in `AGENTS.md`; keep `ARCADE_PLAN.md`, `ARCADE_PROGRESS.md`, `ARCADE_TESTS.md` current and do not tick anything unverified. Add a CHRONO bullet to `AGENTS.md` once merged.
- Run `npm run arcade:test`, `npm run build` and `node scripts/chrono-e2e.mjs` after each phase; commit and push at each phase end with the standard trailers.
- Start by asking the owner the five questions in section 4 if they are not already answered in the conversation.

## 9. Progress log

### Phase 0 (done except the glTF pipeline)
- `feature/chrono-lake-city` merged and its API routes reviewed (owner-scoped save, AI dialogue off unless `CHRONO_AI=1`).
- Perf overlay: `?perf=1` or the P key shows fps, frame ms, draw calls, triangles, geometries, textures, shader programs, resolution and tier.
- `?quality=low|medium|high|ultra` forces a tier for that visit and does not overwrite the saved setting.
- `scripts/chrono-shots.mjs`: fixed-camera shots plus renderer stats (`stats-<tier>.json`) at seven spots. It uses a dev-only `window.__chrono` hook, which is not present in production builds.
- **Not done yet:** the glTF/KTX2/meshopt loader and compression script. Phase 1 needed no models, so it moves to the start of Phase 2/3.

### Phase 1 (first pass done)
- `components/chrono/engine/atmosphere.js`:
  - physical sky (Preetham) whose environment map lights the scene;
  - drifting fbm cloud dome;
  - warm or cool sun colour by elevation;
  - a shadow box that follows the player, snapped to texels so shadows do not shimmer;
  - height fog patched into every built-in material, with `FOG_GLSL` for custom shaders.
- The lake now has a wave shader with fresnel sky reflection, sun glint and fog.
- Post-processing on High and Ultra (`optimization/finish.js`): MSAA, GTAO ambient occlusion clipped to the city, soft bloom, then a grade (saturation, warm highlights and cool shadows, contrast, vignette, grain). It is rebuilt when the tier changes. Low and Medium skip it.
- Shadow maps by tier: 256 / 1024 / 2048 / 4096.
- Before/after shots are in `docs/chrono/visual/` (1280x720; High tier; software GPU).
- Draw calls are still under 500 at every spot. On High, GTAO's normal pass roughly doubles the triangle count (about 1.1–1.2 M against about 0.6 M before).
- **Not verified:** real frame rates. The container renders in software (about 4–7 fps on Medium, which means nothing). The owner must measure with `?perf=1` on a Chromebook (Low), a school laptop (Medium) and a gaming PC (High/Ultra).
- `scripts/chrono-e2e.mjs` times out in this container while walking to the third witness. Codex's unmodified merge times out at the same step, so the cause is the software renderer combined with the 0.11 s frame-step cap, not Phase 1. Run it on a machine with a GPU, and pass `CHROMIUM=/opt/pw-browsers/chromium` in cloud sessions.
- **Left for Phase 1 polish:**
  - time-of-day presets;
  - god rays and dust motes;
  - contact shadows;
  - SMAA on the post path for tiers without MSAA;
  - depth of field in dialogue close-ups.

### Phase 2 (materials), Phase 4 (people) first pass, plus mobile
- **Assets:** `scripts/chrono-assets.mjs` downloads Poly Haven CC0 textures and models, simplifies them (meshopt), resizes textures to 512 px WebP and writes `public/chrono/CREDITS.md`. Every model is under 6k triangles; the whole set is about 10 MB.
  - Glazed or porcelain pots and a weed "shrub" were tried and dropped: unglazed earthenware only.
- **Surfaces** (`engine/assets.js`):
  - Lime plaster (also tinted for the red and blue shrines) over red tezontle rubble footings, stone paving, mud chinampas, weathered planks, willow bark, reed thatch; concrete and block walls in the garage.
  - World-space mapping means scaled boxes never stretch.
  - Low-frequency colour variation hides tiling, and only walls get damp footings.
  - Tiers: Low uses colour only at 512 px, Medium all maps at 512 px, High and Ultra all maps at 1024 px.
- **Props:** instanced, one draw per part.
  - Market: baskets, a lidded basket, terracotta pots, black-on-orange ollas, wooden bowls and plates, avocados and sweet potatoes.
  - Doorways: water jars and ferns.
  - Plaza: fire pits.
  - Causeway and platform edges: boulders and stones.
  - Garage: shelves, tool cart, barrels, tyres, crates, propane tanks, bins, a ladder.
- **Foliage** (`engine/foliage.js`): ahuejote willows and shrubs built from alpha leaf cards with crown-bent normals.
  - They sway in the wind, and their shadows respect the cut-outs.
  - They are kept out of GTAO's normal pass (`userData.noAO`).
- **People** (`characters/human.js`): skinned skeletons, one continuous body blended at the joints, and the rigid parts merged in. The result is one mesh and one draw call per person.
  - Clothing for 1500: maxtlatl, tilmatli knotted at the shoulder and sandals; or huipil with an embroidered neckline, cueitl wrap skirt (skinned to the thighs) and the two-horn hairstyle.
  - The traveller wears a 1986 field jacket, trousers and boots.
  - Animation is procedural: walk, run, and idle with breathing, weight shift and head turns.
- **Mobile** (`engine/touch.js`):
  - Controls: a floating analog stick, drag-to-look, and thumb-sized buttons that send the same key codes as the keyboard.
  - Input and layout: an analog pad in `motion.js`; phone HUD layouts for landscape and portrait; safe-area insets; no pinch-zoom.
  - Graphics: touch devices start on Low with a render scale of at least 1:1 and a wider lens in portrait.
- **Budgets measured here** (software GPU, so these are counts, not speed):
  - Phone Low at 844x390: 40–63 draw calls and 170–350k triangles.
  - High: about 200–700 draw calls and 1.1–1.7M triangles. Shadow and GTAO passes re-draw the scene.
- **Still to do:**
  - Real-device fps (`?perf=1`).
  - Maize as leaf cards (the crops still use small sphere leaves, the largest remaining cost).
  - Better hair and faces.
  - Hand-authored animation clips (mocap-quality motion needs licensed clips, which we do not have).
  - Building detail (carved friezes, painted murals), water reflections of buildings, the car model, the GLTF hero vehicle.

