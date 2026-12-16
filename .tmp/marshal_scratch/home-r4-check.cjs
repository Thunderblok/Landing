const assert = require('node:assert/strict');
const { chromium } = require('/home/mo/.npm/_npx/9833c18b2d85bc59/node_modules/playwright');
(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--enable-unsafe-swiftshader', '--disable-background-networking', '--disable-dev-shm-usage', '--no-sandbox']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const requests = [];
    const errors = [];
    page.on('request', request => requests.push(request.url()));
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
    await page.goto('http://127.0.0.1:8765/', { waitUntil: 'networkidle' });
    assert(!requests.some(url => /three\.module|substrate-hero/.test(url)));
    const activate = page.locator('#activate-scene');
    await activate.click();
    await page.locator('.webgl-ready').waitFor({ timeout: 6000 });
    assert(requests.some(url => url.endsWith('three.module.js')));
    assert.equal(await activate.textContent(), 'Pause scene');
    await page.locator('.scene-frame').hover();
    await page.screenshot({ path: '.private/shots/home_r4_scene_1440.png' });
    await activate.click();
    assert.equal(await activate.textContent(), 'Play scene');
    await activate.click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await activate.waitFor({ state: 'hidden' });
    await page.locator('.webgl-ready').waitFor({ state: 'detached' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await activate.waitFor();
    assert.equal(await activate.textContent(), 'Play scene');
    await activate.press('Enter');
    await page.locator('.webgl-ready').waitFor({ timeout: 6000 });
    await activate.click();
    await page.locator('#decision-deny').click();
    assert.equal(await page.locator('#gate-result').textContent(), 'Refused');
    assert.equal(await page.locator('#receipt-state').textContent(), 'No action receipt');
    assert(!await page.locator('#receipt-fields').isVisible());
    await page.locator('#decision-allow').click();
    assert.equal(await page.locator('#receipt-state').textContent(), 'Action receipt');
    assert(await page.locator('#receipt-fields').isVisible());
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('http://127.0.0.1:8765/', { waitUntil: 'networkidle' });
      const size = await page.evaluate(() => ({ document: document.documentElement.scrollWidth, viewport: innerWidth }));
      assert(size.document <= size.viewport, JSON.stringify(size));
      if (width === 390) {
        const drawer = page.locator('#site-links');
        await drawer.waitFor({ state: 'hidden' });
        await page.screenshot({ path: '.private/shots/home_r4_390_fresh.png' });
        await page.locator('.menu-toggle').click();
        await page.locator('#site-links a[href="/docs/"]').waitFor();
        const drawerBackground = await drawer.evaluate(el => getComputedStyle(el).backgroundColor);
        assert.equal(drawerBackground, 'rgb(13, 26, 34)');
        await page.screenshot({ path: '.private/shots/home_r4_390_menu.png' });
        await page.keyboard.press('Escape');
        await drawer.waitFor({ state: 'hidden' });
        assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');
      }
      await page.screenshot({ path: `.private/shots/home_r4_${width}.png` });
      if (width !== 768) {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.screenshot({ path: `.private/shots/home_r4_${width}_full.png`, fullPage: true });
        await page.emulateMedia({ reducedMotion: 'no-preference' });
      }
    }
    assert.deepEqual(errors, []);
    assert(requests.every(url => new URL(url).hostname === '127.0.0.1'));
    console.log('Home checks passed: request boundary, explicit scene load, keyboard restart, reduced motion, both receipt choices, mobile menu, and 390/768/1440 widths.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
