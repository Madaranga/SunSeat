// Simulated GPS, real FastAPI, Photon, Astral and road provider.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { connectSite } from "./testSite.mjs";
const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});
try {
  const page = await browser.newPage({
    viewport: {width:390, height:844}, hasTouch:true, isMobile:true,
    permissions:["geolocation"],
    geolocation: { longitude:79.8612, latitude:6.9271, accuracy:5 },
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", e => { errors.push(e.message); console.error(e); });
  await connectSite(page);
  await page.goto("https://sunseat.test/");
  const tap = name => page.getByRole("button",{name,exact:true}).tap();
  const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tap("Live travel");
  await tap("Start tracking");
  await page.locator(".gps-symbol").waitFor();
  await tap("Get into a bus?");
  await page.getByLabel("To",{exact:true}).fill("Kalutara");
  await page.getByRole("option",{name:/Kalutara, Western Province/}).first().tap();
  await tap("Start bus trip");
  await page.locator(".ride-icon").waitFor();
  await page.locator(".map-panel path.leaflet-interactive[fill='none']:visible").first().waitFor();
  await page.locator(".map-caption").scrollIntoViewIfNeeded();
  console.log(await page.locator(".ride-summary").innerText());
  await fits();
  const slider = page.getByRole("slider");
  await slider.press("End");
  assert.equal(await slider.inputValue(), await slider.getAttribute("max"));
  await page.locator(".leaflet-tile-loaded").first().waitFor();
  await page.waitForTimeout(600);
  if (process.env.RIDE_SCREEN) await page.locator(".live-map").screenshot({path:process.env.RIDE_SCREEN});
  await tap("Follow me");
  await page.waitForTimeout(4600);
  await page.context().setGeolocation({longitude:79.8612, latitude:6.928, accuracy:5});
  await page.getByText("0° N", {exact:true}).waitFor();
  await page.locator(".heading-ray").waitFor();
  await page.setViewportSize({width:1366,height:900});
  await tap("Full route");
  await fits();
  await tap("End bus trip");
  await page.locator(".ride-icon").waitFor({state:"detached"});
  await tap("Stop tracking");
  await page.locator(".gps-symbol").waitFor({state:"detached"});
  if (process.env.DAYLIGHT_CHECK) {
    await page.context().setGeolocation({longitude:-104.99, latitude:39.74, accuracy:5});
    await tap("Start tracking");
    await page.locator(".sun-ray").waitFor();
    console.log(await page.locator(".map-caption").innerText());
    if (process.env.RIDE_SCREEN) {
      await page.waitForTimeout(800);
      await page.locator(".live-map").screenshot({path:process.env.RIDE_SCREEN + ".day.png"});
    }
    await tap("Stop tracking");
  }
  assert.deepEqual(errors,[]);
  console.log("Bus mode passed");
} finally { await browser.close(); }
