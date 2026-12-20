# S1 vehicle model

Run `node --test scripts/autolab-vehicle.test.mjs` to verify shared pick IDs, service target availability, geometry bounds, wheel contact, door/hood/liftgate travel, ground-relative lift bed and reset. The integrated browser screenshot at 1170 × 755 confirmed assembled framing with both side panels. Standalone Chromium inspection identified lift-post occlusion, which prompted the switch to an underbody scissor lift. Raised lift travel is numerically tested. Real-world safety certification and collision testing remain out of scope for the current model.

The generator in `app/autolab/vehicle.js` builds in millimeters with crank origin, +Z forward, +X vehicle left, Y up. Front axle Z −150, rear −2660, tire radius 315 and unlifted road Y −500. Numbering follows front left, front right, rear left, rear right. Panel lofts interpolate cross sections. Each registry group merges its local meshes by finish and retains a local pivot for hinged movement. The viewer translates the entire world for lift travel, so the bed compensates to remain at ground level.

## Fidelity limits

- This original training model is schematic. Seat scale, the curved skin, suspension pickup points, hose routing and attachment clearances require mechanical review. Some panel seams have gaps. There is no collision solver.
- Brake pairs, lugs, sensor clusters, linkages and several service parts are selectable sets. The manual transaxle has an exterior housing and simplified clutch and differential. Gear stacks, pedal travel, operational lamps, belt motion, radiator fan drive, working HVAC and articulated suspension are unfinished.
- The lowered lift uses compressed geometry. Hinge poses switch immediately. Interference between the drivetrain, accessories, tubing and service access must be audited against the full model before procedural certification.
Wheel, lug and disc mesh pivots now follow the roller angle. The chassis remains stationary.

The clutch pack includes separate pressure plate, release bearing and input shaft targets. The roller test uses the shared drivetrain integrator. Workshop scenery in workshop.js uses merged static geometry and a procedural floor and shadow. It is excluded from the part inventory. The stand and workshop tooling represent training fixtures and do not simulate rated load capacity.
