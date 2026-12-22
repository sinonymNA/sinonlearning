# Sinon Story Studio (`/studio`)

Makes pop history videos in the browser. Paste a script and get a draft; then drag, drop, draw and record on it; then export an MP4. No backend, no accounts, no map tiles, no paid APIs, no AI. Clips, pictures and recordings never leave the computer.

## Making an episode

1. **Start** from a script (one paragraph per scene), a template, a project file or the finished example. "Copy the prompt" gives any chatbot the format, and its answer can be pasted into the same box.
2. **Edit on the video.** Click a layer to move, resize or turn it (hold Alt to stop snapping). Drag a map to move it, scroll to zoom, drag pins. Drop or paste pictures and clips anywhere; several at once become one scene each.
3. **Time it** below: drag scenes to reorder, pull an edge to change length, slide layer bars, split at the playhead.
4. **Record** from the teleprompter. Each scene becomes as long as its take.
5. **Export** the video, a thumbnail, subtitles (SRT), credits, or a `.story` project file with everything in it.

Keys: space plays; arrows step a frame, or nudge the selected layer (Shift for more); S splits; Delete, Ctrl+D, Ctrl+Z, Ctrl+Shift+Z; Alt+arrows reorder a focused scene; Escape deselects.

## Files

| File | What it does |
| --- | --- |
| `src/studio/schema.ts` | The storyboard format (zod), limits, defaults, parser. The single source of truth. |
| `src/studio/themes.ts` | Colour themes and font pairs. |
| `src/studio/actions.ts` | Every structural edit as a pure function (insert, move, split...). |
| `src/studio/script.ts`, `places.ts`, `prompt.ts`, `templates.ts` | Script to scenes by rules; the offline gazetteer; the chatbot prompt; templates. |
| `src/studio/text.ts`, `sound.ts` | Captions, counting numbers, subtitles; which sound effect plays when. |
| `src/studio/VideoComposition.tsx` | Scenes, transitions, captions, voices, music and effects on one timeline. |
| `src/studio/scenes/` | `MapScene`, `FramedClipScene`, `DataCalloutScene`, `StoryScenes` (title, quote, timeline, versus, collage), `Layers`, and the look in `shared.tsx`. |
| `src/studio/geo.ts`, `lod.ts` | Projections and camera; level of detail, so a frame only projects what it shows. |
| `src/studio/media.ts` | The library and projects in IndexedDB (`storystudio`), and the project file format. |
| `src/studio/cutout.ts`, `commons.ts` | Background removal for plain backgrounds; free picture search. |
| `src/studio/exportVideo.ts` | Codec check, MP4 render, stills, download. |
| `src/studio/editor/` | `StudioApp` (shell), `store` (state, undo, autosave), `Home`, `Stage`, `Timeline`, `panels` (left), `forms` (right), `Recorder`, `ExportPanel`, `fields`. |

## Storyboard

Eight scene types: `title`, `map`, `framedClip`, `dataCallout`, `quote`, `timeline`, `versus`, `canvas`. Any scene can carry `layers` (`image`, `text`, `mark`, `icon`), placed in fractions of the frame, so an episode survives a change of shape. Coordinates are `[longitude, latitude]`. `*Stars*` highlight words in titles and quotes. Media is referred to as `media:<id>`. Episodes from the first version still open, and one left in localStorage is moved into the library.

## Rules for scenes

- Everything is a function of the frame number. No timers, CSS animations, `Date.now` or `Math.random`, or the export will not match the preview. Use `dice(seed)` for scatter.
- Use `useStyle().length` for the scene's length, not `durationInFrames`: a scene stays on, frozen, while the next one arrives.
- The exporter redraws the page on a canvas and supports a subset of CSS. Use one gradient per element. Avoid `repeating-linear-gradient` and `backdrop-filter`. Never set `background` next to `backgroundColor`: an undefined shorthand wipes the colour.
- Clips and sounds use `Video` and `Audio` from `@remotion/media`. Other players do not export.
- Anything loaded late must hold a `useDelayRender()` handle, as `useWorld` does.
- SVG ids must be unique per instance (`useId`): the timeline shows the same scenes as the preview.
- Chart data must say where it comes from. The demo's chart is illustrative and says so.

## Sources

- Map data: Natural Earth (public domain) through `world-atlas`. Borders are modern; do not present them as those of the period.
- Fonts: `public/fonts/studio`, each with its licence file.
- Sound effects: made by `scripts/studio-sfx.mjs`. Stickers and `rice-ticket.svg`: original drawings, not archival images. Icons: lucide (ISC).
- Free picture search sends the search words, and nothing else, from the browser to Wikimedia Commons. Only public domain, CC0, CC BY and CC BY-SA results are listed, and the credit is stored with the picture. CC BY-SA work asks for the same licence on adaptations.

## Remotion licence and usage ping

- Remotion is free for individuals, non-profits and companies of up to three people. Larger companies need a paid licence: https://www.remotion.dev/license. The owner has to decide which applies.
- Set `NEXT_PUBLIC_REMOTION_LICENSE_KEY` to `free-license` or to a company key. Without it exports work and the browser console shows a reminder.
- Every video export sends one usage ping to `www.remotion.pro` (site address, success, a random id). It holds no storyboard text or media, and Remotion offers no option to turn it off. The page tells people. If the ping is blocked, the export still works.
- Keep all `remotion` and `@remotion/*` packages on the same exact version.

## Bundling

`next.config.ts` points `mediabunny` (the MP4 library inside Remotion) at its single-file build. Without that, production builds run some of its modules twice and any export with sound fails, while the development server works. Always run the browser check against `npm run build && npm run start` before shipping.

## Checks

- `node --test arcade-server/tests/studio.test.mjs`: format, old episodes, script drafting, places, editing, captions, subtitles, cut-outs, theme contrast, map detail.
- `node scripts/studio-e2e.mjs <url>/studio [outDir] [script,editing,files,sound,demo,limits]`: the whole editor by mouse and keyboard, and real exports. Wikimedia is mocked. Needs `ffmpeg` and `ffprobe`.
- `node scripts/studio-shot.mjs <url>/studio <outDir> all [storyboard.json] ['{"theme":"daylight"}']`: a still of every scene from the real exporter.
