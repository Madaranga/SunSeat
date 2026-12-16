import { chromium } from "playwright";
import assert from "node:assert/strict";
const url = process.env.SUNSEAT_URL;
assert(url?.startsWith("https://"));
const browser = await chromium.launch();
try {
  for (const width of [1366, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      isMobile: width < 500,
      hasTouch: width < 500,
    });
    page.on("pageerror", (err) => console.error(err.message));
    await page.goto(url, { timeout: 60000 });
    await page.getByLabel("From", { exact: true }).fill("Colombo");
    await page.getByRole("button", { name: "Colombo", exact: true }).click();
    await page.getByLabel("Departure time").fill("08:00");
    await page.getByLabel("Departure date").fill("2026-12-17");
    if (width < 500) await page.getByLabel("Reverse journey").click();
    const response = page.waitForResponse(
      (r) => r.url().endsWith("/api/analysis"),
      { timeout: 65000 },
    );
    await page.getByText("Find my seat").click();
    const r = await response;
    console.log(width, r.status(), (await r.text()).slice(0, 115));
    assert(r.ok());
    const data = await r.json();
    await page.getByText("Sit on the " + data.best + " side").waitFor();
    await page.locator(".leaflet-interactive:visible").first().waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page
      .locator("section.card")
      .first()
      .screenshot({ path: "../docs/live-" + width + ".png" });
    await page
      .locator(".leaflet-interactive:visible")
      .first()
      .evaluate((el) =>
        el.dispatchEvent(new MouseEvent("click", { bubbles: true })),
      );
    await page.getByText(/Azimuth/).waitFor();
    await page.getByLabel("Toggle theme").click();
    await page.locator(".app.dark").waitFor();
    console.log("Verified", width, data.best, data.provider);
    await page.close();
  }
} finally {
  await browser.close();
}
