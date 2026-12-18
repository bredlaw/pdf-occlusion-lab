// Optional regeneration. Only synthetic HTML is opened. No HTTP or browser account.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const python = process.env.PYTHON || 'python3';
const tmp = mkdtempSync(join(tmpdir(), 'dispatch-'));
const fontDir = execFileSync(
  python,
  [
    '-I',
    '-B',
    '-c',
    'import reportlab,pathlib;print(pathlib.Path(reportlab.__file__).parent/"fonts")',
  ],
  { encoding: 'utf8' }
).trim();
const doc = readFileSync('workflow/dispatch.html', 'utf8').replace(
  'VERA_DATA',
  readFileSync(join(fontDir, 'Vera.ttf')).toString('base64')
);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  console.log('Chrome', browser.version());
  const context = await browser.newContext({ offline: true });
  const page = await context.newPage();
  for (const variant of ['internal', 'reissued']) {
    await page.setContent(variant === 'internal' ? doc : doc.replace('JOB-4092', ''));
    await page.evaluate(() => document.fonts.ready);
    await page.pdf({
      path: join(tmp, variant + '.pdf'),
      preferCSSPageSize: true,
      printBackground: true,
      tagged: false,
      displayHeaderFooter: false,
    });
  }
  const license = readFileSync(join(fontDir, 'bitstream-vera-license.txt'));
  writeFileSync('workflow/bitstream-vera-license.txt', license);
  execFileSync(python, ['-I', '-B', 'workflow/overlay.py', tmp]);
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
