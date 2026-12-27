# AutoLab learning path · zero to diagnostician

Status: proposed redesign (A50). Replaces the chapter order in career.mjs and the lesson format in curriculum.mjs/Coach.jsx once built. Existing repairs, cases, tools and part IDs are kept and re-sequenced.

## Why the current flow fails (measured)

- 38 of 50 lessons ask a question whose answer words never appear in the text shown before the question. The answer usually lives in `advanced`, which is shown only after passing. The player is quizzed on things they were never taught.
- There is no starting point. Chapter 1 opens with surprise starts, stored heat and cabin air. Nothing explains what a car is, what an engine needs or why. Lesson 3 is torque arithmetic. Lesson 10 cites a pressure-volume integral.
- Each lesson is one sentence of explanation, then "find these parts", then a two-choice quiz. Identification comes before understanding, and a two-choice quiz rewards guessing.
- The full 3D car is used to teach single mechanisms. Incomplete or simplified geometry is then the only picture of the idea.

## The target, stated honestly

"Diagnose any car issue" is not something a simulator can certify. The achievable and valuable target: **a learner who can take a customer complaint on the S1, reason from symptom to system to cause, choose the test that tells two causes apart, fix it and prove the fix**, and who can explain the same method on a car they have never seen. Chapter 11's 25 customer files are the graduation exam for that.

## Lesson format v2 · one idea per lesson

Every lesson runs the same five beats. No beat may use a term that has not been introduced.

1. **Hook.** A real situation or question ("Why does an engine need air?"). One sentence, no jargon.
2. **See it.** A purpose-built animated explainer of only this mechanism (an SVG/2D scene like the stand fixtures), not the whole car. The model never has to be complete to teach.
3. **Play with it.** The learner changes one thing and watches the result (take away the spark, close the throttle, turn the crank). Leo narrates what changed.
4. **Explain it back.** 2–3 questions with 3–4 choices, each answered by something on screen in beats 2–3. A wrong answer gets feedback written for that wrong choice, then a reworded retry. No math until Milestone 7, and then only with a worked example first.
5. **Find it on the car.** Only now locate the part(s) on the 3D S1 or diagram, with the explainer still visible.

Rules enforced by a test (planned `autolab-learning.test.mjs`):
- Every answer cites the `evidence` id of a beat-2/3 line that contains it.
- A lesson introduces at most 2 new terms. Each is in the glossary and shown as a tap-to-define word.
- A lesson only uses terms introduced earlier in the path (term-order check).
- Every repair job is preceded by the lessons that explain it.

## Milestones

Each milestone ends with a **can-do check** (a short mixed review plus a practical task) and a repair that uses what it taught. XP gates stay; credit still needs a clean run.

| # | Milestone | The learner can… | Lessons (new or rewritten) | Capstone repair |
|---|---|---|---|---|
| 0 | What a car does | name the five jobs (make power, deliver it, stop, steer, run the electrics) and point to each system on the car | Five jobs walk-around · The car as a team | none, plus the bay rules: never work on a running or hot car (moved from lessons 0–1 to just-in-time) |
| 1 | Why an engine runs | explain that an engine burns fuel and air to push pistons, and name its four needs: **air, fuel, spark, compression** | Fire pushes a piston · Piston to crank · Four strokes, one at a time · Valves and timing (no rpm math) · What happens if one need is missing | Air filter (air), cabin filter (contrast: the cabin's air, not the engine's) |
| 2 | Keeping it alive | explain why oil and coolant exist, and read the oil and temperature warnings | Friction and oil · Oil path · Heat and coolant · Thermostat · Radiator and fan | Oil service, thermostat |
| 3 | Electricity you can measure | explain a circuit as a loop, measure battery and charging voltage, tell a bad battery from a bad connection | Circuit loop (water analogy) · Voltage vs current · Ground return · Fuses · Starting · Charging | Terminal, battery, fuse, starter, belt, alternator |
| 4 | Feeding the four needs | trace air, fuel and spark to a cylinder and explain how the computer adjusts fuel | Air path · Fuel path · Spark path · Sensors and feedback (O2, airflow) | Coil, plug, MAF, vacuum, injector, fuel pump, oxygen |
| 5 | Power to the road | trace torque from crank to tire and explain the clutch, gears and differential | Clutch · Gears · Differential · Axles | Axle, clutch |
| 6 | Stop, steer, ride | explain brake pressure, steering and suspension, and measure wear | Brake hydraulics · Pads and discs · ABS · Steering · Springs and dampers · Tires and bearings | Wheel, rotation, pads, rotor, ABS, bearing, strut, arm |
| 7 | The diagnostic method | follow complaint → verify → which system → which need is missing → test that separates two causes → fix → prove | Thinking like a doctor · Symptom to system · Splitting the problem · Tests that tell causes apart (math enters here, with worked examples) | Compression test, oil pump |
| 8 | Diagnosis with support fading | solve guided cases where Leo first thinks aloud, then fills only gaps, then only watches | Worked case → completion case → solo case for each family: no-crank, crank-no-start, misfire, lean, overheating, charging, brakes, noise | Existing 25 cases, three support levels |
| 9 | Graduation | solve customer files with no guidance, explain the evidence and retest | Chapter 11 Expert files (unchanged, still blind) | Expert files |
| E | Engine builder (elective) | do timing, head and rebuild work on the stand | Existing Chapter 10 lessons | Timing, head service, head gasket, rebuild (after A49 pacing) |

The engine stand moves to an elective. Rebuilding an engine is not on the path to diagnosis, and at 263 steps it is the wrong thing to put in the middle of the main route.

## Models

The 3D S1 is a simplified training model (243 selectable entries). Making it complete and realistic is a large asset job and is not what makes people learn. Plan:
- Teach each idea with a dedicated explainer scene (beat 2) built in the style of the stand fixtures.
- Use the 3D car for finding parts, free exploration and repairs.
- Run a model audit: screenshot every part each lesson and repair points to. Fix or hide parts that are missing, floating or misleading before they appear in a lesson. Track this in A51.

## Build order

Status: steps 1 and 2 are done (see CURRENT_STATE). Lessons introduce at most 5 new words, credit is given on completion and every mistake is explained.

1. Lesson engine v2 (five beats, multi-choice with per-choice feedback, evidence rule, term order) plus the content test. Keep old lessons playable until replaced.
2. Milestones 0 and 1 in full (the first 30 minutes decide whether anyone keeps playing). Browser-test them from an empty profile on phone landscape.
3. Milestones 2–6, rewriting the 50 lessons into the new format and reusing their part IDs.
4. Milestones 7–8 (the diagnostic method and support fading), built on the existing 25 cases.
5. Re-sequence career.mjs. Migrate saved credits: a finished old lesson credits its replacement so no learner loses progress.
