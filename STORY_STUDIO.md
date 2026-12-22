# Sinon Story Studio (`/studio`)

Turns a storyboard into a narrated explainer video, all in the browser: animated maps, framed evidence and data callouts, previewed live and exported as an MP4. No backend, no accounts, no map tiles, no paid APIs. Uploaded clips never leave the computer.

## Files

| File | What it does |
| --- | --- |
| `src/studio/schema.ts` | The storyboard format (zod), its limits and defaults, the parser, the demo episode. The single source of truth. |
| `src/studio/VideoComposition.tsx` | Puts scenes, narration captions and voiceover on the timeline. |
| `src/studio/scenes/*.tsx` | `MapScene`, `FramedClipScene`, `DataCalloutScene`, and the shared look in `shared.tsx`. |
| `src/studio/geo.ts`, `lod.ts` | Projections and the camera; level of detail, so a frame only projects what it shows. |
| `src/studio/text.ts` | Caption splitting and counting numbers (pure). |
| `src/studio/media.ts` | Uploaded files as object URLs. |
| `src/studio/exportVideo.ts` | Codec check, MP4 render, download. |
| `src/studio/editor/*.tsx` | The editor page. `app/studio/page.tsx` only loads it, in the browser. |

## Storyboard

`meta` and three scene types (`map`, `framedClip`, `dataCallout`). Coordinates are `[longitude, latitude]`. Paste a script into the JSON tab, with or without a code fence, and it is checked as you type: mistakes are named by path and the preview keeps the last working version. Missing ids, sizes and optional fields are filled in. The page's own Export JSON gives a full example to show an LLM.

Fields added to the original brief: `meta.landStyle`, `meta.showCaptions`, `meta.voiceoverName`; for clips `mediaType`, `mediaName`, `startFromSeconds`, `fit`; for callouts `chartLabel`.

The episode is saved in localStorage (`storystudio:v1`). Uploads are not: browsers drop object URLs when the tab closes, so the page asks for those files again.

## Rules for scenes

- Everything is a function of the frame number. No timers, CSS animations, `Date.now` or `Math.random`, or the export will not match the preview.
- The exporter redraws the page on a canvas and supports a subset of CSS. Use one gradient per element, and SVG paths for grids and scanlines. Avoid `repeating-linear-gradient` and `backdrop-filter`.
- Clips and voiceover use `Video` and `Audio` from `@remotion/media`. Other players do not export.
- Anything loaded late must hold a `useDelayRender()` handle, as `useWorld` does.
- Chart data must say where it comes from in `chartLabel`. The demo's chart is illustrative and says so. The demo's picture (`public/studio/rice-ticket.svg`) is an original drawing, not an archival image.

## Remotion licence and usage ping

- Remotion is free for individuals, non-profits and companies of up to three people. Larger companies need a paid licence: https://www.remotion.dev/license. The owner has to decide which applies.
- Set `NEXT_PUBLIC_REMOTION_LICENSE_KEY` to `free-license` or to a company key. Without it exports work and the browser console shows a reminder.
- Every export sends one usage ping to `www.remotion.pro` (site address, success, a random id). It holds no storyboard text or media, and Remotion offers no option to turn it off. The page tells people. If the ping is blocked, the export still works.
- Keep all `remotion` and `@remotion/*` packages on the same exact version.

Map data is Natural Earth (public domain) through `world-atlas`. Borders are modern, so do not present them as the borders of the period shown.

## Bundling

`next.config.ts` points `mediabunny` (the MP4 library inside Remotion) at its single-file build. Without that, production builds run some of its modules twice and any export with sound fails, while the development server works. Always run the browser check against `npm run build && npm run start` before shipping.

## Checks

- `node --test arcade-server/tests/studio.test.mjs`: parser, captions, numbers, map detail.
- `node scripts/studio-e2e.mjs <url>/studio`: editing, JSON sync, undo, import/export, reload, a portrait export, an export with a clip and voiceover, and the notice shown without WebCodecs. Needs `ffmpeg` and `ffprobe`.
- `node scripts/studio-shot.mjs <url>/studio <outDir> 1,5,9 [16:9|9:16] [storyboard.json]`: screenshots at chosen seconds (development server only).
