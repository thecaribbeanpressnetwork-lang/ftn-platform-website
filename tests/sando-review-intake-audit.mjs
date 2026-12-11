// Browser verification against an HTTP-served checkout or Cloudflare review URL.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin = new URL(process.env.SANDO_REVIEW_ORIGIN || 'http://127.0.0.1:18799');
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME || undefined });

try {
  for (const [edition, width] of [['civic', 390], ['neural', 360], ['civic', 1280]]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (value) => { window.copiedReference = value; } } }));
    const errors = [];
    const unexpected = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() === 'GET' && (url.origin === origin.origin || /^([a-z]+\.)?tile\.openstreetmap\.org$/.test(url.hostname))) return route.continue();
      unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
      return route.abort();
    });
    await page.goto(new URL(`/sando/connect/?edition=${edition}`, origin).href);
    await page.waitForFunction(() => window.FTNReports?.getReports().length === 48);
    assert.equal(await page.locator('#agreementGate').isVisible(), false);
    assert.deepEqual(await page.evaluate(() => [window.FTN_CONFIG.LOCAL_REVIEW, window.FTN_CONFIG.SUPABASE.enabled]), [true, false]);

    await page.locator('.nl-report').click();
    await page.locator('#agreeAll').check();
    await page.locator('#agreementContinueBtn').click();
    const form = page.locator('#issueForm');
    const title = 'Standing water near the Cocoyea footpath';
    await form.locator('#title').fill(title);
    await form.locator('#category').selectOption('Drainage Issue');
    await form.locator('#community').fill('Cocoyea');
    await form.locator('#landmark').fill('Near the community centre');
    await form.locator('#description').fill('Water is pooling next to the footpath after rain, and pedestrians have to step into the road to pass.');
    await form.locator('#urgency').selectOption('High');
    await form.locator('#estimatedSize').selectOption('Large');
    const evidence = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2sAAAAASUVORK5CYII=', 'base64');
    await form.locator('#photoGallery').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: evidence });
    await page.locator('#photoPreview img').first().waitFor();
    await form.locator('button[type="submit"]').click();
    await page.locator('#reviewSummaryList').getByText('Large', { exact: true }).waitFor();
    await page.locator('#confirmSubmitBtn').click();
    await page.getByText('Your report is saved on this device.', { exact: true }).waitFor();
    const reference = await page.locator('#caseNumber').innerText();
    assert(reference);
    assert.match(await page.locator('#successSavedAt').innerText(), /AST$/);
    await page.getByRole('button', { name: 'Copy reference' }).click();
    assert.equal(await page.evaluate(() => window.copiedReference), reference);
    const saveReceipt = page.getByRole('button', { name: 'Save receipt to gallery' });
    if (edition === 'civic') {
      await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true }));
      const [download] = await Promise.all([page.waitForEvent('download'), saveReceipt.click()]);
      const image = await readFile(await download.path());
      assert.equal(download.suggestedFilename(), 'sando-connect-' + reference + '.png');
      assert.equal(image.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
      assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [960, 640]);
    } else {
      await page.evaluate(() => {
        Object.defineProperty(navigator, 'canShare', {value: ({files}) => files[0].type === 'image/png'});
        Object.defineProperty(navigator, 'share', {value: async ({files}) => { window.sharedReceipt = {name: files[0].name, type: files[0].type}; }});
      });
      await saveReceipt.click();
      assert.deepEqual(await page.evaluate(() => window.sharedReceipt), {name:'sando-connect-' + reference + '.png', type:'image/png'});
    }
    await page.locator('#successSection').getByRole('button', { name: 'My reports' }).click();
    assert(await page.locator('#reportHistorySection').isVisible());
    await page.reload();
    await page.waitForFunction((value) => window.FTNReports?.getReports().some((report) => report.title === value), title);
    const report = await page.evaluate((value) => window.FTNReports.getReports().find((report) => report.title === value), title);
    assert.equal(report.estimatedSize, 'Large');
    assert.equal(report.severity, 'High');
    assert.equal(report.landmark, 'Near the community centre');
    assert.equal(report.contactPreference, 'anonymous');
    assert.equal(report.reporter_contact, '');
    assert.equal(report.photos.length, 1);
    assert.equal(await page.evaluate(() => window.FTNReports.getOfflineQueue().length), 0);

    await page.evaluate(() => window.FTNUI.showSection('newstip'));
    const tip = 'A local community update to verify on this device.';
    await page.locator('#newsTipDescription').fill(tip);
    await page.locator('#newsTipSubmitBtn').click();
    await page.locator('#newsTipSuccess').waitFor();
    await page.reload();
    await page.waitForFunction((value) => window.FTNNewsTips?.getQueue().some((item) => item.description === value), tip);
    const savedTip = await page.evaluate((value) => window.FTNNewsTips.getQueue().find((item) => item.description === value), tip);
    assert.equal(savedTip.uploadStatus, 'queued_local');
    assert.equal(Object.hasOwn(savedTip, 'deviceMetadata'), false);
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
    console.log(`${edition.toUpperCase()} ${width}px: consent, 48 samples, photo, extent, severity, anonymous record, tip persistence and zero external submissions passed`);
    await context.close();
  }
} finally {
  await browser.close();
}
