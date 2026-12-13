import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.CHRONO_BASE || "http://localhost:3542",
  out = process.env.CHRONO_SHOTS || "../chrono-shots";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } }),
  errors = [];
page.on("pageerror", (e) => {
  errors.push(String(e));
  console.error(e);
});
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const click = (name) => page.getByRole("button", { name, exact: true }).click();
try {
  for (const route of ["/", "/arcade", "/chrono"]) {
    const r = await page.goto(base + route);
    assert.equal(r.status(), 200);
  }
  await page.getByRole("button", { name: "New Journey" }).waitFor();
  await click("Settings");
  for (const quality of ["0", "2", "3", "1"]) {
    await page.getByLabel("Graphics quality").selectOption(quality);
    await page.waitForTimeout(500);
  }
  await page.getByLabel("Reduced flash and camera shake").check();
  await click("Back");
  await page.waitForTimeout(700);
  await page.screenshot({ path: out + "/01-garage.jpg" });
  await click("New Journey");
  await click("Arm coordinates · Tenochtitlan · 1500 CE");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () =>
      document
        .querySelector(".hud")
        ?.textContent.includes("The city on the lake"),
    null,
    { timeout: 90000 },
  );
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.waitForTimeout(500);
  await page.screenshot({ path: out + "/02-lake.jpg" });
  await page.keyboard.press("c");
  await page.waitForTimeout(250);
  await page.keyboard.press("c");
  await page.keyboard.press("c");
  await page.keyboard.press("e");
  await page.waitForFunction(() =>
    document.querySelector(".meter")?.textContent.includes("Field compass"),
  );
  // Follow the causeway and two cross streets with real movement input.
  const travel = async (axis, to) => {
    const from = Number(
      await page.locator(".hud").getAttribute("data-" + axis),
    );
    if (Math.abs(to - from) < 0.55) return;
    const direction = Math.sign(to - from),
      key =
        axis === "x" ? (direction > 0 ? "d" : "a") : direction > 0 ? "s" : "w";
    await page.keyboard.down("Shift");
    await page.keyboard.down(key);
    try {
      await page.waitForFunction(
        ([axis, to, sign]) =>
          sign * (Number(document.querySelector(".hud").dataset[axis]) - to) >=
          -0.45,
        [axis, to, direction],
        { timeout: 60000, polling: 50 },
      );
    } finally {
      await page.keyboard.up(key);
      await page.keyboard.up("Shift");
    }
  };
  const record = async (name, ask) => {
    await page.keyboard.press("e");
    await page.getByRole("heading", { name, exact: true }).waitFor();
    await click(ask);
    await click("Record evidence");
    console.log("Recorded", name);
  };
  await travel("z", 36);
  await travel("x", 4);
  await record("Acatl", "Why take the water route?");
  await travel("z", 12);
  await travel("x", -28);
  await record("Xochitl", "Where is the soil beneath these crops?");
  await travel("x", 28);
  await record("Citlali", "Did you make everything on this mat?");
  await page.screenshot({ path: out + "/03-market.jpg" });
  await travel("x", 0);
  await travel("z", -25);
  await travel("x", 29);
  await record("Tochtli", "Who decides what comes here?");
  await travel("x", 0);
  await travel("z", -46);
  await record("Cuicatl", "Why do two stairways rise together?");
  await travel("z", 54);
  await page.keyboard.press("e");
  for (const [label, value] of [
    ["Answer", "Lake farming and tribute sustained the city."],
    ["Cite evidence", "Raised beds and tribute bundles."],
    ["Explain", "Food and goods moved from producers to the capital."],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await click("File response");
  await page.keyboard.press("Tab");
  await page.getByText("Completed investigation").waitFor();
  await page.screenshot({ path: out + "/04-fieldbook.jpg" });
  await page.getByLabel("Personal notes").fill("Canoes link shore and city.");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await page.getByRole("heading", { name: "Lake basin" }).waitFor();
  await page.reload();
  await click("Continue");
  await page.waitForFunction(() =>
    document
      .querySelector(".hud")
      ?.textContent.includes("The city on the lake"),
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await page.getByLabel("Personal notes").inputValue(),
    "Canoes link shore and city.",
  );
  await page.keyboard.press("Escape");
  const metrics = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const start = performance.now();
        let frames = 0;
        function sample() {
          frames++;
          if (performance.now() - start > 2500) {
            resolve({
              fps: Math.round((frames * 1000) / (performance.now() - start)),
              heapMiB: Math.round(performance.memory.usedJSHeapSize / 1048576),
            });
          } else requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      }),
  );
  console.log("Browser sample", metrics);
  assert.deepEqual(errors, []);
  console.log("Production journey, journal, refresh and route smoke passed");
} finally {
  await browser.close();
}
