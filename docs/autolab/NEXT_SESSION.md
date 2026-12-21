# Resume

Use codex/autolab-workshop from sinonymNA/sinonlearning. Read CURRENT_STATE, TEST_RESULTS and KNOWN_ISSUES. Use Node 24 and install locked dependencies with npm ci if needed. Run node --test scripts/autolab*.test.mjs and npm run build. Start npm run start on port 3000 after building. Set CHROMIUM_PATH if Chromium is outside /usr/bin. Run graphics suites serially on CPU-only hosts. Regenerate with node scripts/autolab-registry.mjs --write and node scripts/autolab-assets.mjs --write after model changes.


A06 still needs GPU frame-time and readability measurements. Check the distant vehicle simplification in an open-bay service view. Before release have an instructor review the timing fixture, tool selections, pressure, lift and electrical assumptions. No deployment verified.

For game work, first run CHAPTER=1 node scripts/autolab-game-e2e.mjs against /autolab?diagram=1. It covers both filters and unlocks chapter two. Check A32 and A33. Free Lab and the original direct workstation must still work.

Next implement A41. Use the isolated inlet fixture to compare reference and measured air at the same RPM and load. Require evidence before service. Run EXTENDED=1 node scripts/autolab-tools-e2e.mjs against /autolab?diagram=1 for all six Chapter 2 jobs and OIL=1 for the Chapter 3 oil service. Preserve previous toolbox credits, service prerequisites and unguided expert files.
