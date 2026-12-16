import { chromium } from "playwright";
import assert from "node:assert/strict";
import { connectSite } from "./testSite.mjs";
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e));
  await connectSite(page);
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()?.errorText));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.url(), r.status());
  });
  await page.goto("https://sunseat.test/");
  await page.getByText("Find my seat").waitFor();
  for (const [width, height] of [
    [1366, 900],
    [320, 760],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    console.log(
      width,
      await page.evaluate(() => document.documentElement.scrollWidth),
    );
    if (width !== 320)
      await page.screenshot({
        path: "../docs/" + width + ".png",
        fullPage: true,
        animations: "disabled",
      });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.getByLabel("From", { exact: true }).fill("Colombo");
  await page.getByRole("button", { name: "Colombo", exact: true }).click();
  await page.getByLabel("Departure time").fill("08:00");
  await page.getByLabel("Departure date").fill("2026-12-17");
  await page.getByText("Find my seat").click();
  await page
    .locator("section.card,[role=alert]")
    .first()
    .waitFor({ timeout: 65000 });
  console.log((await page.locator("main").innerText()).slice(-650));
  await page.locator(".leaflet-container").waitFor({ timeout: 5000 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.setViewportSize({ width: 1366, height: 900 });
  await page
    .locator("section.card")
    .first()
    .screenshot({ path: "../docs/result.png" });
  await page.getByText("Compare ±1 hour").click();
  await page.getByText(/07:00 ·/).waitFor({ timeout: 65000 });
  await page
    .locator(".leaflet-interactive")
    .first()
    .evaluate((el) =>
      el.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
  await page.getByText(/Azimuth/).waitFor({ timeout: 4000 });
  await page
    .locator(".leaflet-tile-loaded")
    .first()
    .waitFor({ timeout: 30000 });
  console.log(
    "Map tiles loaded",
    await page.locator(".leaflet-tile-loaded").count(),
  );
  await page.getByLabel("Toggle theme").click();
  await page.locator(".app.dark").waitFor();
  await page.getByText("Live travel").click();
  await page.getByText("Start tracking").click();
  await page.getByText(/permission denied|GPS unavailable/).waitFor();
  console.log("Browser checks passed");
} finally {
  await browser.close();
}
