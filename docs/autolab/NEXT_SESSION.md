# Resume

Use codex/autolab-workshop from sinonymNA/sinonlearning. Read CURRENT_STATE, TEST_RESULTS and KNOWN_ISSUES. Use Node 24 and install locked dependencies with npm ci if needed. Run node --test scripts/autolab*.test.mjs and npm run build. Start npm run start on port 3000 after building. Set CHROMIUM_PATH if Chromium is outside /usr/bin. Run graphics suites serially on CPU-only hosts. Regenerate with node scripts/autolab-registry.mjs --write and node scripts/autolab-assets.mjs --write after model changes.

Next run A29. Extend scripts/autolab-exam-e2e.mjs to seed one remaining case for each fault, beginning with a running alternator test and the cold coolant leak. Require manual point selection, test an incorrect conclusion, check saved readings and play through Expert service. Verify that a clean retry is possible after failed credit. Repeat on a real touch device. Run browser automation serially on CPU renderers.

A06 still needs GPU frame-time and readability measurements. Check the distant vehicle simplification in an open-bay service view. Before release have an instructor review the timing fixture, tool selections, pressure, lift and electrical assumptions. No deployment verified.
