# Backlog
ID | Priority | Description | Dependencies | Acceptance | Implementation | Verification | Remaining
---|---|---|---|---|---|---|---
A01 | P0 | Engine workbench | baseline | 720° cycle and live 3D browser tests | IMPLEMENTED | VERIFIED | Repeat after renderer updates
A02 | P0 | Component inventory | A01 | Independently audit ≥200 physical parts and links | IN PROGRESS | IN PROGRESS | Exclude workshop and display groups, verify placements
A03 | P0 | Repairs | A02 | All 30 specified repairs from safety through post-test and scoring | IN PROGRESS | IN PROGRESS | Audit advanced fixtures and add individual torque checks
A04 | P0 | Diagnostic service | A03 | 25 cases with measured diagnosis, repair and retest | IN PROGRESS | IN PROGRESS | Verify all 25 through the browser including low compression
A05 | P1 | Instruction | A02 | 50 lessons, assessment, observed progression and references | IN PROGRESS | IN PROGRESS | Instructor and source review, challenge variety and mastered-state feedback
A06 | P1 | Rendering | A01 | 60 desktop and 30 mobile FPS in representative scenes | IN PROGRESS | IN PROGRESS | Profile real devices after lazy geometry and adaptive resolution
A07 | P1 | Workshop | A02 | Finished surfaces, lift, tools, shadows, no major intersections | IN PROGRESS | IN PROGRESS | Review workshop on hardware and verify occlusion
A08 | P1 | Camera and overlays | A01 | Inspect all systems, trace connections and save views | IN PROGRESS | IN PROGRESS | Review walk and fly controls, outline and flow direction
A09 | P1 | Learner records | A05 | Account isolation, local resume, review recommendations | IN PROGRESS | IN PROGRESS | Exercise recovery in Chromium and test signed-in account separation
A10 | P0 | Release | A01–A09 | Production build, licenses, target devices, Railway and audit ≥95 | IN PROGRESS | NOT STARTED | Build passed. Complete remaining gates before release
A11 | P1 | Safety and access | A03 | No unsafe lift, hot or moving service, keyboard and touch parity | IN PROGRESS | IN PROGRESS | Individual fasteners, lift positions, accessibility audit
A12 | P1 | Vehicle systems | A02 | All listed subassemblies and measured interactions | IN PROGRESS | IN PROGRESS | HVAC, fuel regulation, manual gearbox internals, emissions and suspension
A13 | P0 | Clutch service | A03 | Transmission support and axle extraction, alignment, pressure plate seating and controlled drive retest | IMPLEMENTED | IN PROGRESS | Review clutch fixture and transmission support
A14 | P0 | Timing chain service | A01 | Lock crank and cams, release tension, fit chain, verify two revolutions and timing | IMPLEMENTED | IN PROGRESS | Gauge and hand turns passed. Review actual clearances
A15 | P0 | Head removal | A14 | Cool, drain, disconnect manifolds, release head sequence and protect deck | IN PROGRESS | IN PROGRESS | Verify individual bolt passes, physical deck protection and instructor review
A16 | P0 | Head gasket | A15 | Confirm sealing fault, inspect faces, renew and prove compression and pressure | IN PROGRESS | IN PROGRESS | Distinguish leak paths and measure actual pressure loss
A17 | P0 | Engine rebuild | A15 | Complete bearing and ring measurement, safe reassembly, prime and retest | IN PROGRESS | IN PROGRESS | Model bearing clearance and out-of-range corrections
A18 | P1 | Training references | A05 | Trace safety and service assertions to reviewed public sources | IN PROGRESS | IN PROGRESS | Six public sources mapped in REFERENCES. Expand safety coverage and obtain instructor review
A19 | P1 | End-to-end repair coverage | A03 | Every order executable by browser with negative gates | IN PROGRESS | IN PROGRESS | Extend 3D and unguided negative coverage. Diagram paths passed across revisions
A20 | P0 | Oil pump lift conflict | A03 | New and interrupted jobs complete with shared lift interlocks | IMPLEMENTED | VERIFIED | Keep seeded recovery and diagnosis in regression runs
A21 | P1 | Deck fasteners | A15 | Individual turns, rejected shortcuts, saved progress, correct tool passes in browser | IMPLEMENTED | IN PROGRESS | Mobile visibility. Head service, gasket and rebuild passed in Chromium
A22 | P1 | Local recovery | A09 | Preserve a bad project before a clean save and retain valid active work | IMPLEMENTED | VERIFIED | Test quota errors separately under A09
A23 | P1 | Lesson browser regression | A05 | All 50 activities and restored mastery history pass in diagram mode | IMPLEMENTED | VERIFIED | Extend coverage to small touch devices
A24 | P1 | Post-mastery feedback | A05 | A learner who passes all activities sees a suitable review option | IMPLEMENTED | VERIFIED | Monitor long-term retention
A25 | P1 | Cutaway visibility | A01 | Engine cutaway suppresses unsupported head hardware and floating hose ends while preserving inspection | IMPLEMENTED | IN PROGRESS | Review partial casting and filter-group semantics
A26 | P1 | Raised vehicle framing | A07 | Lift, engine bay and wheels remain visible with access controls open | IMPLEMENTED | IN PROGRESS | Access moved. Review lift base clipping on narrow devices
A27 | P0 | Mechanic career | A05, A19 | Map every lesson and order once, enforce XP gates, pass first order and seeded final exam in browser | IMPLEMENTED | VERIFIED | Expand independent play coverage under A29
A28 | P1 | Test notebook | A27 | Compare two measurements after reload and cap history at 30 | IMPLEMENTED | VERIFIED | Consider archived summaries
A29 | P0 | Independent customer exams | A27, A28 | All 25 files pass without guidance, with failed-credit retries and touch checks | IN PROGRESS | IN PROGRESS | All 25 diagram files and a failed-credit retry passed across runs. Verify touch and 3D
A30 | P1 | Diagnostic reasoning | A29 | Require a learner to explain why a recorded comparison excludes an alternative, with targeted feedback on the two readings | IMPLEMENTED | VERIFIED | Review measurement assumptions with an instructor
A31 | P0 | Title screen and Leo | A27 | Choose Career or Free Lab before 3D loads, see the map, complete an unassisted lesson and restore XP after reload | IMPLEMENTED | VERIFIED | Check browser assistive technology and physical devices
A32 | P1 | Introductory repair dialogue | A31 | Use simplified tools for both filters, restore interrupted disassembly and earn credit only after verification | IMPLEMENTED | IN PROGRESS | Both passed in Chromium diagram and 3D touch viewports. Test on physical phones
A33 | P1 | Guided workshop on small screens | A32 | Extend the in-view action layout to later repairs with tool choice, interlocks and recovery | IN PROGRESS | IN PROGRESS | First 34 verified in simulated viewports. Expand to later tools and keep expert files unguided
A34 | P0 | Landscape toolbox | A31 | Rotate without losing state, earn a flashlight by aiming and apply it to the two filter orders | IMPLEMENTED | VERIFIED | Test mobile Safari and Android on hardware
A35 | P1 | Fastener tools | A33 | Select compatible socket, drive ratchet and release torque at click, verify terminal order | IMPLEMENTED | VERIFIED | Improve three-dimensional gestures and torque model
A36 | P1 | Accessory service | A35 | Operate fuse puller and tensioner, verify remaining chapter two services in landscape | IMPLEMENTED | VERIFIED | Repeat on phone hardware
A37 | P1 | Guided oil service | A36 | Position pan, release filter, check seal, torque plug, meter 4 L and verify saved oil state | IMPLEMENTED | VERIFIED | Review real-world distinctions with instructor
A38 | P1 | Engine service | A37 | Prime replacement pump and work through all four coil connectors during cover service with correct checks and reassembly | IMPLEMENTED | VERIFIED | Repeat on a physical device
A39 | P1 | Ignition and compression | A38 | Release coil connectors, use deep socket, test all cylinders, reject incorrect interpretation and restart | IMPLEMENTED | VERIFIED | Add uneven compression cases to the guided game
A40 | P1 | Continuous career regression | A39 | Complete the first four chapters from empty storage without granting credit in test code | IMPLEMENTED | VERIFIED | Repeat on a mobile GPU with WebGL
A41 | P1 | Metered intake and vacuum | A39 | Inspect sensing element without contact, use Torx driver and clamp pliers and compare airflow and trim after repair | IMPLEMENTED | VERIFIED | Add more varied evidence and retest on real hardware
A42 | P1 | Closed fuel service and exhaust | A41 | Recover pressure before disconnecting, identify weak delivery, refit and test seals, warm the replaced oxygen sensor | IMPLEMENTED | VERIFIED | Independent fuel-system safety review and physical-device validation
A43 | P1 | Guided cooling service | A42 | Block hot service, recover coolant, perform a vacuum refill and pressure hold, verify all five cooling repairs | IMPLEMENTED | VERIFIED | Confirm pressure and thermal assumptions with an instructor
A44 | P1 | Road contact chapter | A43 | Pass wheel refit, same-side rotation, pad seating, disc measurement and pickup verification | IMPLEMENTED | VERIFIED | Check real touch input and challenge mode
A45 | P1 | Steering and suspension | A44 | Complete bearing, strut and arm jobs with support and geometry checks | IMPLEMENTED | VERIFIED | Assess mounting and alignment accuracy
A46 | P1 | Drive chapter | A45 | Complete CV axle and clutch jobs, including drive and release verification | IMPLEMENTED | VERIFIED | Validate physical assumptions and 3D flow
A47 | P1 | Guided engine stand | A46 | Integrate saved fixture components and complete timing, head service, head gasket and rebuild using guided tools | IMPLEMENTED | VERIFIED | Diagram mode with seeded credits only. Repeat in 3D and from an empty profile
A49 | P1 | Stand pacing | A47 | A student can finish each stand order in one class period without skipping a safety or measurement decision | NOT STARTED | NOT STARTED | Rebuild is 263 guided steps. Batch identical per-cylinder operations after the first is done correctly, keep the interlocks per part
A48 | P0 | Final acceptance | A47 | All 38 orders and 25 Expert files pass on the release revision, with device, safety, accessibility, licensing and deployment evidence | NOT STARTED | NOT STARTED | Complete open release checks in QUALITY_AUDIT and KNOWN_ISSUES
