import { chromium } from "playwright";
import assert from "node:assert/strict";
// Emulated device locations only. All solar responses come from production.
const browser = await chromium.launch();
const origin = process.env.SUNSEAT_URL;
assert(origin?.startsWith("https://"));
try {
  const ctx = await browser.newContext({
    permissions: ["geolocation"],
    isMobile: true,
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const page = await ctx.newPage();
  const point = (latitude, accuracy = 5) =>
    ctx.setGeolocation({ latitude, longitude: -105, accuracy });
  await point(20);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto(origin);
  const text = (t) => page.getByText(t, { exact: true });
  const check = async (t) => {
    await text(t).waitFor({ timeout: 15000 });
    console.log(t);
  };
  await text("Live travel").click();
  await text("Start tracking").click();
  await check("GPS · Connected");
  await check("±5 m");
  await new Promise((resolve) => setTimeout(resolve, 4600));
  await point(20.000001);
  await check("Stationary");
  await page.locator("dd").nth(2).filter({ hasText: /°/ }).waitFor();
  await page.locator("dd").nth(3).filter({ hasText: /°/ }).waitFor();
  await page.screenshot({ path: "../docs/stationary.png", fullPage: true });
  assert(!(await page.getByText(/Choose .* side/).count()));
  async function move(lat) {
    // Space the fixes beyond the four-second sample interval.
    await new Promise((resolve) => setTimeout(resolve, 4500));
    const result = page.waitForResponse((r) => r.url().endsWith("/api/live"), {
      timeout: 14000,
    });
    await point(lat);
    const r = await result;
    assert(r.ok());
    const data = await r.json();
    console.log(data.side, data.bearing, data.elevation);
    const side = { left: "right", right: "left" }[data.side] || "either";
    await check("Choose " + side + " side");
    await check(data.bearing === 0 ? "0° N" : "180° S");
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    return data;
  }
  const a = await move(20.0006);
  await page.screenshot({ path: "../docs/moving.png", fullPage: true });
  const b = await move(20);
  assert.equal(a.bearing, 0);
  assert.equal(b.bearing, 180);
  await point(20.0001, 100);
  await check("GPS · Weak signal");
  assert(!(await page.getByText(/Choose .* side/).count()));
  await text("Stop tracking").click();
  await check("GPS · Off");
} finally {
  await browser.close();
}
