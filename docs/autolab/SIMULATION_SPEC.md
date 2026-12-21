# AutoLab vehicle and simulation contract

All dimensions, thresholds, operating maps and service values are fictional training assumptions. They carry no manufacturer approval. Use the simulation to explore dependencies, never as a source of real service limits.

## Mechanical reference

The compact training car uses a transverse 1.817 L inline four, port fuel injection, coil-on-plug ignition, a chain-driven DOHC head with four valves per cylinder, liquid cooling, a wet sump and a nominal 12 V negative-ground electrical system. Its five-speed manual transaxle drives the front wheels through a 4.08 final drive. Front suspension is independent. Brakes are hydraulic discs. Diagnostic codes are teaching examples with selected OBD-II style identifiers. No hardware interface is provided.

Engine-local coordinates in mm have +Y up and +X along the crankshaft toward cylinder 1. Cylinder spacing is 94 mm, bore 82 mm, stroke 86 mm and connecting-rod length 143 mm. Engine angle is degrees after cylinder 1 firing TDC on a 720° cycle. Firing offsets are 0°, 180°, 360°, 540° for cylinders 1, 3, 4, 2 respectively. At cylinder phase θ, the crankpin travels in Y and Z as (43 cos θ, 43 sin θ). Wrist pin height equals crankpin Y plus √(143² − crankpin Z²). Heights span 100 to 186 mm. A cam turns once per two crankshaft revolutions.

| Phase | Nominal stroke | Valve and ignition assumptions |
|---|---|---|
| 0–180° | Power | Ignition starts at 710° on the preceding compression stroke. The indicator persists through 2° after TDC. Exhaust opens 40° before BDC. |
| 180–360° | Exhaust | Intake opens at 350°. Port injection runs from 350 to 435°. |
| 360–540° | Intake | Exhaust closes at 370°, giving 20° overlap. |
| 540–720° | Compression | Intake closes at 580°. |

Both valve sets use 9 mm × sin²(π × opening fraction) across their 230° windows. These profiles represent fixed timing. They omit lash, variable timing, follower compliance and pressure-dependent flow. Spark and injection fields from cycle() show scheduled windows. Vehicle ignition and injection arrays indicate circuit availability. A missed firing increments the matching counter when the crank crosses firing TDC. A normal indicator sequence does not establish compression or actual combustion.

## State integration

The JSON object returned by fresh() is mutated by start(), stop(), shift(), advance(), injectFault() and clearCodes(). A host pauses by supplying no time and adjusts playback by scaling elapsed seconds. Scrubbing angle is a kinematic inspection and does not consume fuel or generate fault samples. advance() retains fractional ticks and integrates at 120 Hz. Display sampling can alias fast motion. Use slow playback to observe individual events.

- The starter requires loaded voltage ≥8 V. Failed starter, charge, terminal loss, immobilized service states and missing essential parts affect starting. A successful 220 RPM crank transitions after 0.55 s. The attempt times out at 2 s. At least three firing-capable cylinders are required.
- A speed governor targets 800 RPM warm or 1050 RPM cold idle through 6200 RPM under full unloaded demand. Load and intake restriction reduce demand response. Indicated mass flow derives from displacement, intake events per second, throttle filling fraction and an assumed air density of 1.18 g/L. Fuel use is an empirical approximation in L/s with warm enrichment on loss of oxygen feedback. A biased airflow signal derates the speed target. A vacuum leak perturbs idle speed and fuel trim. Nominal rail pressure is 350 kPa. The weak pump drops below the 170 kPa teaching threshold under high demand.
- Rest voltage and estimated starter load derive from battery charge fraction. An operating alternator supplies 14.15 V. Battery charge rises or decays under fixed current assumptions. Belt loss during operation interrupts charging and water circulation. Missing belt at startup triggers an assembly interlock.
- Coolant capacity is 6 L. Two lumped temperatures exchange heat in proportion to pump speed, fill level and thermostat position. The thermostat opens over 82–94 °C. Fan hysteresis spans 93–99 °C. Airflow increases with roller speed. The 4 L lubrication circuit computes pressure from speed, cold viscosity, pickup coverage and relief limit. Low fill, load and oil leakage affect pickup. The rig stops after ten simulated seconds of sustained pressure below 65 kPa. This test window is for virtual gauge practice only. Shutdown also protects against extreme depletion and overtemperature. There is no CFD, measured pump map, viscosity grade or guaranteed safe running time.
- Five forward ratios are 3.54, 1.95, 1.34, 1.03, 0.82. Select 0 for neutral. Clutch engagement ranges from 0 (pedal depressed) to 1 (engaged). The training rollers use equivalent mass 1230 kg, tyre radius 0.305 m and engine inertia 0.22 kg m². Per tick the speed-matching impulse is (engine angular speed − road speed × k)/(1/inertia + k²/mass), limited by 245 Nm × engagement² × dt, with k = overall ratio / radius. Road load, a quadratic drag term and training brake pressure up to 8000 kPa oppose motion. Release the clutch gradually with throttle to launch. A sudden engagement at rest can stall the engine. Simplifications include no reverse, traction limits, differential slip, wheel lock, steering dynamics or ABS control loop.
- injectFault() enables one underlying condition. For historical codes it runs a separate warm operating sample for one second, preserving only resulting codes and the earliest freeze frame. A new case starts from fresh state. Erasing codes leaves the fault active. Individual diagnostic fixtures include static readings such as bearing clearance, brake runout, a compression array in kPa and a 30 km/h wheel speed reference. These are distinct from live roller readings. The training thresholds, DTC timing and simulated fixtures do not reproduce a specific ECU.
- Limitations include simplified one-fault behavior, training-only safety interlocks, no closed-loop combustion analysis, component deformation, battery chemistry or validated service procedures. Service actions and UI framing are separate from these equations.

## Reproducible checks

Run `node scripts/autolab-sim.test.mjs`. Eight tests cover all integer crank degrees, firing offset and lift assumptions, starter states, charge and fluid effects, fault clearing, JSON continuation under two frame cadences, restriction and roller dynamics. These numerical invariants do not certify the rendered mesh, browser controls, real vehicle behavior or real-world safety.

S1 electrical exercise values are relative to normalized starter resistance 1. Loaded voltage at the posts now excludes losses along the ground connection. Internal resistance follows the existing empirical charge curve. A loose terminal adds 1.7 normalized resistance units. Voltage at the starter is the resting voltage divided by total resistance. Voltage at the posts also includes the voltage across the cable. This stand omits real inrush, temperature and battery chemistry. electrical.mjs samples a fresh independent S1 at rest, 0.2 seconds into a start attempt and after another 2 seconds. No customer state is changed by an exercise.

The simplified torque training compares a fictional setting to a displayed target, then checks the release time after the click. It does not model clamping load. The ratchet counts only forward strokes. All settings are specific to the exercise.

## Accessory and oil fixtures
F7 is a fictional 15 A pump circuit. Only the designated rating fits the exercise after a simulated circuit check. The accessory bar permits belt transfer within 70–90% of fixture travel. Returning to zero completes the operation. These percentages describe a game control. They do not represent spring torque or a manufacturer procedure.

The pan exercise requires both predicted landing points within the rim before drain removal. Oil transfers to the waste counter at plug removal. A 60° game stroke releases the filter band. Inspection asks about double gaskets. The plug uses a fictional 25 N·m setting. The graduated dispenser blocks any dose other than the S1 training fill of 4 L. Oil transfer and level verification are discrete. Disposal, leak dynamics and a physical dipstick are outside this fixture.

A closed training stand uses three complete primer strokes after oil pump replacement. A partial return does not recharge the chamber. The S1 plug socket uses a fictional 16 mm hex and 18 N·m setting. The connector exercise blocks pulling until latch release and requires a retention check on refit. The compression tester displays 0%, 60%, 86%, 97%, 100% and 100% of the cylinder's current modeled pressure. This is an illustrative peak-hold sequence. Only a vented and removed gauge submits the sample to the service engine. Compare minimum to 90% of maximum on the S1. The exercise uses the isolated external drive and the same service prerequisites as the workstation. This threshold and the fixture are training assumptions.

Inlet evidence uses warm deterministic S1 stand runs at zero and half throttle. Indicated mg/rev equals g/s × 60,000 / rpm. The simulated meter reports 48% of modeled airflow under bias. An intake leak instead raises trim most at closed throttle. During verification the guided display uses live readings. The two training cases do not establish a general diagnostic rule.

Fuel station movement previews a pressure change until work() checks isolation or seal readiness. The 350 kPa hold and equal-pulse injector volumes of 18, 17, 9 and 19 mL are training samples. They do not model fluid dynamics. The S1 captive air-meter screw uses a T20 quarter turn. Its sensor socket uses a fictional 22 mm drive and 40 N·m setting. Never apply these to an actual vehicle.

## Guided chassis fixtures at 4f852d0

The cooling service graph refuses recovery above 45 °C or 16 kPa. The S1 training station uses a −65 kPa vacuum setting, 6 L fill and a 90 kPa pressure check. The visual control previews the operation. The service rules commit the recovered or filled quantity. The hold is a simplified result.

The five-lug wheel fixture uses an S1 star pattern of 1, 3, 5, 2, 4 and a fictional 110 N·m setting. A complete pass updates the lug group. Partial fixture gestures reset when the tool closes. The friction jobs compare lining thickness and disc runout against S1 thresholds of 5 mm and 0.08 mm. Three training pedal strokes seat the pads. The brake pressure condition is at least 1,000 kPa. Suspension geometry uses simulated play. It does not measure real alignment angles. The guarded clutch exercise runs the drive-and-release check on a state copy before service verification.

Other torque settings in toolkit.mjs are fictional and sometimes represent a group of fasteners. Do not use any of these values for a real vehicle.
