# Resume

Use codex/autolab-workshop from sinonymNA/sinonlearning. Read CURRENT_STATE, TEST_RESULTS and KNOWN_ISSUES. Use Node 24 and install locked dependencies with npm ci if needed. Run node --test scripts/autolab*.test.mjs and npm run build. Start npm run start on port 3000 after building. Set CHROMIUM_PATH if Chromium is outside /usr/bin. Run graphics suites serially on CPU-only hosts. Regenerate with node scripts/autolab-registry.mjs --write and node scripts/autolab-assets.mjs --write after model changes.

Next engineering action is A06. Profile the scene on a WebGL 2 device with no concurrent build, first in the default engine cutaway and then the vehicle. Record frame times, renderer draw calls, triangle counts and memory separately. In viewer.js avoid preparing the vehicle geometry until first needed while retaining the complete search index from diagramParts.json. Verify every car selection from both the tree and guided service after this change. Check both assembly switching directions, saved views, context cleanup and the motion of all four pistons.

The separate A25 and A26 issues are visible in the cutaway and lift captures. Review the hidden casting groups together with unsupported fasteners and hose ends. Keep selected parts accessible. Move the Access tray out of the way of lift travel. Technical review of service assumptions, clearance, fastener loads and safety remains open. Do not merge for production on counts alone.

For test commands see TEST_RESULTS. The earlier oil-pump conflict is fixed and a pre-fix save can resume. The latest head procedure now includes 40 individual turns, so do not revert to earlier action counts. No software renderer measurement can establish desktop or phone GPU performance.
