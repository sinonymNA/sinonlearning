# AutoLab work orders

All instructions and values are fictional training exercises. No published manufacturer torque values or vehicle-specific service information are used. Use an appropriate vehicle manual, PPE and supervision for real repairs.

## Repair scope

33 work orders exercise a shared dependency graph. Ground clamp service and battery replacement share the negative-first rule. Engine and cabin filters require independent closure removal. Cylinder 3 plug and coil jobs require connector and bolt release. Oil service requires a raised vehicle, drain pan, removal and inspection of the filter, sump closure and 4 L refill. Front wheel refit requires lift and lug removal. The airflow meter uses a Torx driver with connector isolation abstracted into removal.

The service lock blocks starting. Pausing a running engine does not permit disassembly. Oil and plug work require a cold engine. Operation checks require a one-second run with spark, oil pressure and charging after reassembly, except wheel, axle and suspension exercises with stationary fixture checks. Guided suggestions are derived from actual state. Assisted hints cost two points. Each failed action costs five, unrelated replacement eight, and tests beyond three cost two each. Project saves include unfinished orders, tray, replaced part IDs and scored history. Starting another order explicitly resets simulation state and records an unfinished attempt as abandoned.

## Diagnostics

25 randomized customer cases cover starting, charging, engine performance, cooling, lubrication, braking, suspension and ABS. Follow-up detail, historical code scan, freeze frame and simulated tests inform a diagnosis. Selecting a hypothesis reveals its appropriate instrument and location. Each submission requires the corresponding test. Scanning or clearing a code cannot resolve a fault. Tests at a running engine use simulated remote pickups. Bench and visual tests provide modeled evidence, including qualitative observations keyed to the fault. These are simplified fixtures, not full measurement procedures.

24 findings lead to service and verification in the same project (battery, ground, air filter, coil, plug, oil seal, airflow meter, starter, charging, fuse, oxygen sensor, both thermostat states, hose, fan, front pads, rotor ABS sensor, vacuum hose, fuel pump, injector, oil pump, bearing and struts). The low compression case ends at diagnostic referral with the fault still present. Battery case replacement is a training exercise, not a recommendation to discard a discharged battery. Charge and retest before condemning a real unit.

## Remaining work

Need full physical tray views, independent fastener torque and tightening sequences, training for incorrect installation, lead placement, safer multi-stage service access, more than one customer follow-up per case, combined faults and the remaining repair orders. Cabin filter condition is a bench observation only. The scanner reads codes directly without plug insertion. Most cold checks stand in for physical disassembly and controlled bench testing. Scoring is a practice heuristic, not a certification.

## Reproduce

Run `node scripts/autolab-service.test.mjs` for the graph, model IDs, repair legality, all orders, all diagnostic findings and JSON round trips. Run `node scripts/autolab-service-e2e.mjs` with a local server at port 3000 and Chromium available, or pass the full route URL as the first argument. Browser tests use a separate empty profile.

37 Node tests passed, including all nine order routes, all 25 diagnostic cases, including seven repair handoffs, and the complete set of service target IDs checked against generated meshes. Chromium at 1100 × 830 and device pixel ratio 1 showed a legible parts tray and air cleaner after removal. The browser test uses a reduced device pixel ratio by default for software rendering. Set `AUTOLAB_DPR=1` for full-resolution captures.

## Additional work orders
The auxiliary drive, starter, fan and alternator require ground isolation. Compound tools represent terminal, carrier, guide-pin and support operations as groups. A closed coolant fixture requires recovery while cold and depressurized before opening, sealing, vacuum filling and cold pressure verification. Warm tests integrate simulated idle up to eight minutes to observe valve opening, sensor operation or a commanded fan cycle. No real fluid handling, torque or time specifications are implied.

Brake service applies to both front corners. A disc order also requires new pads on both sides. Measurements use a simulated pad gauge or dial indicator. Seat the brakes on the ground and hold modeled hydraulic pressure using Load before verification. The hanger and piston retraction tool are abstract. No hose separation, hydraulic bleeding, bedding or road testing is modeled. Wheel speed uses a fixed roller reference.

## Extended fixtures
Fuel orders isolate ground and use a closed fuel recovery station. Uncoupling requires zero gauge pressure. Reconnect, run the external seal tester and check injection and rail pressure after restart. These fixture results represent modeled conditions. The interface does not teach real fuel handling. A compression survey uses an external cranking simulator with the vehicle isolated. Read all four channels after disabling fuel and removing plugs, classify the pressure spread and verify a restart. It is a healthy engine assessment. The diagnostic low-compression case still calls for leak-down testing and referral.

Hub, CV axle, arm and loaded strut jobs require simulated knuckle support. Complete struts remain assembled and the exercise does not involve releasing stored spring energy. The alignment rack combines loaded-height tightening with an automated geometry check. Wheels use directional front-to-rear rotation with per-tire identity and depth. Seal service requires all four coils to come off. Oil pump work includes pickup and pan removal, a refill and priming.

Training abstractions include compound tools, grouped wiring and fasteners, automatically reseated seals, measurement fixtures and instantaneous changes of pose. Compound tools combine multiple real operations. They do not establish manufacturer procedure accuracy. Most tests exercise the software rules. Live classroom review and separate browser tests of every order remain outstanding.

Of the requested 30 operations, the first 25 have training workflows of varying depth. The additional eight are ground clamp, fuse, vacuum hose, fan, fuel module, oil pump, ABS pickup and loaded strut. The next five requested advanced operations remain open. The order count by itself is insufficient for acceptance.
