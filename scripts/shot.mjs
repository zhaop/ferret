// Screenshot a page with headless Chromium and report console errors.
// Usage: npm run shot -- [url] [output.png]
import { chromium } from "playwright";

const url = process.argv[2] ?? "http://127.0.0.1:8080/";
const out = process.argv[3] ?? "screenshots/shot.png";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("console", (msg) => {
  if (msg.type() === "error" || msg.type() === "warning") console.log(`[${msg.type()}] ${msg.text()}`);
});
page.on("pageerror", (err) => console.log(`[pageerror] ${err.message}`));

await page.goto(url, { waitUntil: "networkidle" });
await page.screenshot({ path: out });
console.log(`Saved ${out}`);
await browser.close();
