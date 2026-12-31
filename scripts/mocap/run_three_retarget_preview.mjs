import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const baseUrl = 'http://127.0.0.1:4173/scripts/mocap/three_retarget_preview.html';
const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
  const browserErrors = [];
  page.on('pageerror', error => browserErrors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push(message.text());
  });
  await page.goto(baseUrl, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.previewDone === true, null, { timeout: 180000 });
  const report = await page.evaluate(() => window.previewReport);
  await mkdir('inspection', { recursive: true });
  await writeFile('inspection/threejs_retarget_preview_report.json', JSON.stringify({ ...report, browserErrors }, null, 2));
  await page.screenshot({ path: 'inspection/threejs_retarget_preview.png', fullPage: true });
  if (browserErrors.length) throw new Error('Browser errors: ' + browserErrors.join(' | '));
  if (report.errors?.length) throw new Error('Retarget preview errors: ' + JSON.stringify(report.errors));
  if (report.clips?.length !== 7) throw new Error('Expected 7 retargeted clips; got ' + (report.clips?.length ?? 0));
  if (report.clips.some(clip => !clip.retargetedTracks || clip.retargetedTracks < 1)) {
    throw new Error('One or more clips produced no retargeted tracks');
  }
  process.stdout.write(JSON.stringify({ clipCount: report.clips.length, clips: report.clips.map(c => ({ file: c.file, tracks: c.retargetedTracks, sourceNamesMatched: c.sourceNamesMatched })) }, null, 2) + '\n');
} finally {
  await browser.close();
}
