# The house look

The author chose this look for everything on the site (24 December 2026), after trying the discus sample. In their words: fluid, not a whole lot visually, just smooth, really cool animations, objects around the screen, the way a company that presents beautifully to everyday people does it.

**In one line:** calm pages with one idea each, and real objects that float, follow your hand and move as if they have weight.

`sample.html` is the working reference; `sample-top.jpg` and `sample-tool.jpg` show it. To run it, put `three.min.js` (three 0.160.1) beside it and serve the folder.

## What makes it

1. **One idea per screen.** One short headline, one thing to look at, one thing to do. If a screen needs two headlines, it is two screens.
2. **Lots of white.** White ground and near-black ink. Colour comes from the objects and from a few flat fields that run edge to edge. No boxes inside boxes, no borders to fill space.
3. **Real objects from the subject.** Three to five things a person could pick up (a disc, a stopwatch, a tape measure), modelled properly and lit like a product photograph. One is large, the rest are small and spread out. Never generic blobs, and never an icon where an object could be.
4. **The same object carries through.** It travels from one section to the next as you scroll and becomes part of what is there: the large disc at the top is the one that gets thrown.
5. **Everything has weight.** Movement uses springs, with a small overshoot, and can be interrupted at any moment. Nothing fades in on a timer and nothing makes a person wait.
6. **It answers the hand.** Objects lean to the pointer, spin when flicked, and change while a slider is being dragged. Numbers count to their new value.
7. **Big, plain type.** One rounded sans (Hanken Grotesk), headlines large and tight, everyday words, sentence case.

## Show at the door, stillness at work

- **Front pages and first visits** get the floating objects and the scroll.
- **Screens used every day** (editors, teacher consoles, logs) keep the type, the space, the flat colour and the springs. Objects there hold still until touched. Nothing drifts beside something a person is trying to read.

## Values in the sample

| | |
|---|---|
| Ink, soft ink | `#1b1c1e`, `#5d6167` |
| Fields | white, turf `#26713a`, tape yellow `#ffc930` |
| Object accent | coral `#ff5229` |
| Headline | weight 600, tracking -0.035em, line height 1.02, `clamp(44px, 8vw, 104px)` |
| Press and hover | `cubic-bezier(.3, 1.7, .5, 1)`, 0.35 to 0.4 s |
| Object springs | stiffness 64 to 120, damping ratio 0.72 |

The colours are this subject's. Another subject brings its own: one main field, one support, one sharp accent.

## How it is built

- One transparent canvas is fixed over the page and ignores the pointer. Section colours sit below it and all words sit above it.
- Objects are tied to empty boxes in the page (`data-o`), so ordinary CSS decides where they go on every screen size.
- One world unit is 100 pixels at the depth of the objects, which lets a 3D thing line up with a line in the page.
- Objects step out of the way of anything a person has to read or use.

## Rules that do not bend

- **Two lights.** Follow the device's light or dark setting. Keep every colour in a variable, with one ink for bright things that stays dark in both, and check that each word can be read in both.
- **A computer is not a big phone.** On a wide window put a second thing beside the first, such as a flat field with the way to the phone, and keep the answer in one view.
- Honour `prefers-reduced-motion`: no drifting and no springs, with everything still there and working.
- Words and controls work without 3D. Pages stop drawing when hidden.
- School Chromebooks matter: cap the pixel ratio, share materials, and fall back to still pictures of the objects where 3D is slow.
- Every word is readable on what is behind it, touch targets are at least 44 px, and nothing scrolls sideways at 360 px.
- Take the ideas from companies that do this well, never their logos, products, photographs or page designs.

## What it applies to

Every new page and tool starts here. An existing page moves over when it is next worked on, and keeps its own rules in `AGENTS.md` (screens that must never scroll, calm arcade hub, low graphics tier) while it does. Games and films keep the art of their own worlds; this look is for the menus, doors and tools around them.

Not yet checked: how smooth the sample is on a real phone or a school Chromebook.
