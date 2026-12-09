// Scratch: screenshot mockup states to check they render (not part of the deliverable).
const { chromium } = require('playwright');
const path = require('path');
const dir = path.resolve(__dirname, '..', 'mockups');
const shots = [["menu.html","two-allergens",390],["kitchen-board.html","marked",1280]];
(async () => {
  const browser = await chromium.launch();
  for (const [file, state, w] of shots) {
    const page = await browser.newPage({ viewport: { width: w < 500 ? 520 : w, height: 900 } });
    const url = 'file://' + path.join(dir, file).replace(/\\/g, '/') + (state ? '?state=' + state : '');
    await page.goto(url);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(__dirname, `${file.replace('.html', '')}-${state || 'index'}.png`), fullPage: false });
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
