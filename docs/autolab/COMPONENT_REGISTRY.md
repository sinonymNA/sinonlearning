# S1 training registry

The authoritative model builders are app/autolab/engine.js and vehicle.js. Each declares a stable id, name, system, lesson text, explosion vector and individually selectable group via add(). The group origin sets the installed transform and pivot. The viewer wraps it in a separate translation frame so explosion does not change the simulation or hinge motion. Materials are cloned per group for independent appearance. System names form the tree. See paths.mjs for representative system connections and service.mjs for access rules, tools, fault evidence and prerequisites. Projects store removed IDs, never meshes.

236 groups at first integration, including four charge effects, four half-casting pairs and a four-part workshop lift. Exclude these non-independent objects before counting components. Numbered cylinder and corner suffixes denote physical instances. Validate every dependency and avoid reusing retired ids. Run node scripts/autolab-assets.mjs --write and node --test scripts/autolab*.test.mjs after generator changes.

No complete independent inventory of meshes, aliases, tolerances, installation torques, wear, fluid ports or wiring terminals yet. Service support covers a subset. An instructor should review the counted inventory separately from the number of selectable entries.
