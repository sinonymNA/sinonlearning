# AutoLab curriculum

Learn has 50 original activities across 22 topics, three depths of explanation, guided model inspection, independent practical checks and a concept prediction with explanatory feedback. Use the hierarchy, search or scene to locate parts. Component order is assessed. Conditions also check engine state for safety, cycle, charging and lubrication tasks. A hint focuses the next part and is counted as support. Misses and support keep a lesson in review even when the last answer is correct.

Progress reflects latest attempts and retains 200 recent results in s.learning alongside the project. Elapsed time includes interruptions. Changing lesson cancels its unfinished attempt. Choose a recommendation in Progress and switch back to Learn. Tutor offers local questions about part function, related concepts and selected telemetry. Glossary terms are embedded.

The single vehicle is a naturally aspirated gasoline manual. Automatic transmissions, boost, hybrid and EV lessons use comparisons to the available car, with no simulated traction circuits or transmissions of those types. Independent practical assessment here primarily tests identification, sequencing and observations. Lab repairs are tracked separately. Timed challenges are available in Progress. No proctored grade, instructor validation or external AI. Model-specific dimensions and timings are training assumptions in SIMULATION_SPEC.md. See REFERENCES for the first six sources. Independent automotive review and a complete source audit remain open.

Tests: node scripts/autolab-learn.test.mjs checks every path against generated geometry, all positive observations and negative observation gating, order, scoring and serialized results. All three tests passed on Node 24. Run node scripts/autolab-learn-e2e.mjs against the dev server to check one full practice and persistence workflow.

For the complete rendered curriculum suite set ALL_LESSONS=1 and run node scripts/autolab-learn-e2e.mjs with the URL of /autolab?diagram=1. It opens the first lesson, restores after completion, selects each subsequent activity, sets operating conditions using the crank and engine controls and searches for every required part. It checks each scored result and the stored history after reload. The script uses the authored answer key. This is a regression test and cannot establish whether a question is educationally sound.

## S1 mechanic career
Eleven chapters progress from safety and filters through electrical, engine, mixture, temperature, road systems, driveline and rebuild work to blind customer exams. Each clean lesson earns 50 XP. Each unique verified order with a score of at least 85, zero safety errors and zero unnecessary replacements earns 100 XP. Earlier eligible practice work counts. The last chapter draws unsolved customer files. A correct first evidence-backed diagnosis plus a qualifying Expert repair earns 150 XP per file. A wrong supported conclusion requires retrying that file. The game rank S1 master mechanic requires 50 lessons, 38 orders and all 25 exams for 10,050 XP. The rank describes success in this fictional simulator only.

Progress displays latest lesson mastery. Career preserves earned lesson credits across later practice attempts. Timed and untimed component rounds score part locations and functions separately and favor missed items. Round scores do not grant XP.

## Playing with Leo
Start in Career. The career map shows completed and upcoming missions across all 11 chapters. An introduction and operating principle lead to a hands-on exercise. Pick a named component or select the model, then tap Check. On the last part, a required operating state must also be present. A hint highlights the correct part. A clean retry is required for credit after assistance or a mistake. The first service jobs explain the purpose of lockout, inspection, fitting and verification while the player performs each action. Later service orders use the existing workshop toolbox. Free Lab provides direct practice without a briefing.

The introductory career path teaches the flashlight before the safety lesson. Players aim at the battery and air cleaner, then interpret what passes through the housing. Filter work reuses the tool on removed media and requires both retaining clips. Chapter two teaches DC voltage and polarity, asks the learner to interpret three pairs of simulated measurements, then unlocks the ratchet and torque wrench when preparing to service a terminal. Prior credits remain valid. Free Lab allows practice without awarding Career tools.

### Guided equipment progression

Chapter | New equipment | Practical evidence
---|---|---
1 | Flashlight | Locate the battery and air cleaner, inspect both filter elements
2 | Multimeter, ratchet, torque wrench, fuse puller, tensioner bar | Compare starter and charging readings, select sizes and directions, manage fuse protection and stored belt tension
3 | Pan, filter wrench, funnel, primer | Capture waste, inspect seals, meter oil, prime the replacement pump and reseat four coil plugs during cover service
4 | Plug socket and compression tester | Protect plug insulation, collect four stable readings and assess cylinder spread

Tool practice can be repeated. Choosing an incompatible tool or missing a practice gesture produces coaching and blocks the action. It does not deduct repair points. The compression comparison uses the work order mistake counter. Later chapters and customer exams still use the workshop controls. Grouped fasteners, simplified fixtures and automatic service checks need instructor review.

Chapter 5 starts with before-service data on a warm training stand. Compare air per crank revolution and fuel trim at two throttle settings. Check a low-biased meter and a leak downstream of the meter. Train with a six-lobe driver and locking pliers. The remaining seven tools are awarded on their first successful use during an order. Use the closed fuel station, line release tool, retaining clip pliers, injector comparator, pump ring fixture, pressure tester and slotted exhaust socket. Free Lab also provides separate practice. Tool names can be searched in the drawer.
