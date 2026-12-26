// Videoni chiqaradi: node tools/render.mjs [uz|ky|uz-vertical|ky-vertical ...] [--frames=0-299] [--jobs=4]
// Hech narsa berilmasa — to'rttasi ham. Natija: out/meldesh-*.mp4
// Video ovozsiz chiqadi (out/tmp), ovoz alohida yig'iladi va me'yorga keltirilib qo'shiladi.
// --ovoz: videoni qayta render qilmay, faqat ovozni yangilaydi (1-2 daqiqa).
import { bundle } from '@remotion/bundler';
import { openBrowser, renderMedia, selectComposition } from '@remotion/renderer';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const IDS = { uz: 'Meldesh-UZ', ky: 'Meldesh-KY', 'uz-vertical': 'Meldesh-UZ-Vertical', 'ky-vertical': 'Meldesh-KY-Vertical' };
const args = process.argv.slice(2);
const opt = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const names = args.filter((a) => IDS[a]);
const range = opt('frames')?.split('-').map(Number);
const browserExecutable = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const common = { browserExecutable, chromiumOptions: { gl: 'angle' }, chromeMode: 'chrome-for-testing' };

fs.mkdirSync('out/tmp', { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts') });

const LUFS = -14; // ijtimoiy tarmoqlar uchun odatiy balandlik
const loud = (file, af = '') => Number(spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `${af}ebur128`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr.split('Summary:').pop().match(/I:\s+(\S+) LUFS/)[1]);
const limit = (gain) => `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=0.79:level=false:attack=2:release=60,aresample=48000`;
async function sound(lang) {
  const wav = `out/tmp/ovoz-${lang}.wav`;
  const composition = await selectComposition({ serveUrl, id: `Ovoz-${lang.toUpperCase()}`, ...common });
  await renderMedia({ serveUrl, composition, ...common, codec: 'wav', concurrency: 6, outputLocation: wav, frameRange: range });
  let gain = LUFS - loud(wav);
  for (let i = 0; i < 3; i++) gain += LUFS - loud(wav, `${limit(gain)},`);
  console.log('ovoz', lang, `+${gain.toFixed(1)} dB`);
  return ['-i', wav, '-af', limit(gain)];
}
const audio = {};
for (const name of names.length ? names : Object.keys(IDS)) {
  const outputLocation = `out/meldesh-${name}${range ? '-sinov' : ''}.mp4`;
  const silent = `out/tmp/${name}${range ? '-sinov' : ''}.mp4`;
  const lang = name.slice(0, 2);
  audio[lang] ??= await sound(lang);
  const mux = () => {
    const [i, wav, ...af] = audio[lang];
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', silent, i, wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', ...af, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', outputLocation]);
    console.log('TAYYOR', outputLocation);
  };
  if (args.includes('--ovoz')) { mux(); continue; }
  const browser = await openBrowser('chrome', common); // har video uchun yangi brauzer: xotira yig'ilib qolmaydi
  const composition = await selectComposition({ serveUrl, id: IDS[name], puppeteerInstance: browser, ...common });
  const t0 = Date.now();
  let shown = -1;
  await renderMedia({
    serveUrl, composition, puppeteerInstance: browser, ...common, codec: 'h264', crf: 18, pixelFormat: 'yuv420p', colorSpace: 'bt709', x264Preset: 'medium',
    imageFormat: 'jpeg', jpegQuality: 93, muted: true, concurrency: Number(opt('jobs') || 4), outputLocation: silent, frameRange: range, timeoutInMilliseconds: 60000,
    onBrowserLog: (l) => l.type === 'error' && console.log('XATO', l.text.slice(0, 300)),
    onProgress: ({ progress }) => { const p = Math.floor(progress * 10); if (p > shown) { shown = p; console.log(name, `${p * 10}%`, `${Math.round((Date.now() - t0) / 1000)} s`); } },
  });
  await browser.close({ silent: true });
  mux();
}
process.exit(0);
