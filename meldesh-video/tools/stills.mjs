// Tanlangan kadrlarni bitta varaqqa yig'adi: node tools/stills.mjs <kompozitsiya> <chiqish.jpg> <kadr,kadr,...> [masshtab]
import { bundle } from '@remotion/bundler';
import { openBrowser, renderStill, selectComposition } from '@remotion/renderer';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [, , id, out, list, scale = '0.42'] = process.argv;
const frames = list.split(',').map(Number);
const browserExecutable = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chromiumOptions = { gl: 'angle' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mstill-'));
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });
const chromeMode = 'chrome-for-testing';
const browser = await openBrowser('chrome', { browserExecutable, chromiumOptions, chromeMode });
const onBrowserLog = (l) => { if (l.type === 'error') console.log('LOG', l.text.slice(0, 300)); };
const composition = await selectComposition({ serveUrl, id, puppeteerInstance: browser, browserExecutable, chromiumOptions, chromeMode, onBrowserLog });
const t0 = Date.now();
let next = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  while (next < frames.length) {
    const i = next++;
    await renderStill({ serveUrl, composition, frame: frames[i], output: path.join(dir, `${String(i).padStart(3, '0')}.jpeg`), imageFormat: 'jpeg', scale: Number(scale), puppeteerInstance: browser, browserExecutable, chromiumOptions, chromeMode, onBrowserLog });
  }
}));
await browser.close({ silent: true });
const v = composition.height > composition.width;
const cols = v ? 6 : 3;
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(dir, '%03d.jpeg'), '-vf', `tile=${cols}x${Math.ceil(frames.length / cols)}:padding=8`, '-frames:v', '1', '-q:v', '3', out]);
console.log(frames.length, 'kadr', Date.now() - t0, 'ms');
process.exit(0);
