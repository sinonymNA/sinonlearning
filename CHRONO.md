# CHRONO

A single-player WebGL 2 investigation at `/chrono`. Open **New Journey**, arm **Tenochtitlan · 1500 CE**, and accelerate down the test straight. On arrival, follow the minimap, stop at a location, and leave the car to talk to its resident. All five evidence records unlock a written response when you return to the car. The city stays open after filing.

## Controls

| Action | Input |
| --- | --- |
| Accelerate, brake/reverse, steer | W, S, A/D |
| Handbrake, headlights, camera, reset | Space, F, C, R |
| Exit a stopped car, interact, re-enter | E |
| Walk, sprint, jump, turn camera | WASD, Shift, Space, mouse |
| Coordinates, journal, map, pause | T, Tab, M, Escape |

## Run and verify

Use the repository's npm install, build and start commands. The renderer and destination load through route-specific imports. All runtime geometry, textures, sky, sound and icons are generated locally or shipped in the repository. Three.js is pinned in the npm lockfile.

- `npm run build`, then `npm start -- -p 3542`.
- `npm run arcade:test` includes vehicle dynamics and character grounding checks.
- `node scripts/chrono-e2e.mjs` runs the keyboard-driven mission and captures screenshots. Set `CHRONO_BASE` to test another server, `CHRONO_SHOTS` to choose an output folder, or `CHROMIUM` for a local Chrome executable.

## Persistence and deployment

Guests use a versioned browser fieldbook. Signed-in players use the existing Arcade/Margins identity and PostgreSQL connection. The server derives the owner from the session, validates field sizes and uses a dedicated `chrono_fieldbooks` table. Account-local browser copies provide a second checkpoint. Continue restores the latest available record. Starting a replacement journey requires confirmation.

Railway can build and serve the feature through the existing Next.js web service. No new environment variable is required to play. Cloud saves use the existing `DATABASE_URL`. To enable the optional dialogue selector, set `CHRONO_AI=1` and configure the existing server-side `ANTHROPIC_API_KEY`. It selects between reviewed lines for a signed-in player; journal text never goes to the model. Scripted conversation works offline from model services.

## Historical interpretation

The map compresses the basin and its districts for navigation. The research vehicle and all named conversational characters are fictional. The notebook distinguishes their dialogue from a translated excerpt of Cortés's 1520 letter and asks students to consider his audience. The five sites draw on the [Museo del Templo Mayor](https://lugares.inah.gob.mx/es/node/4236), [INAH's description of the ceremonial precinct](https://lugares.inah.gob.mx/es/node/4463), and [the Second Letter to Charles V](https://sourcebooks.web.fordham.edu/mod/1520cortes.asp).

## Screenshots

[Garage](docs/chrono/01-garage.jpg) · [Lake arrival](docs/chrono/02-lake.jpg) · [Market](docs/chrono/03-market.jpg) · [Filed investigation](docs/chrono/04-fieldbook.jpg)

## Scope

Tenochtitlan in 1500 is the playable historical destination. The other 30 coordinates are catalog entries for future environments. The simulation currently uses a fixed-step bicycle model with lateral grip and vertical spring damping, simplified colliders, procedural people and authored pedestrian routes. Four-wheel contact simulation, a production character-animation library, a large-scale population simulation, more civilizations, and physical Chromebook qualification remain future work.
