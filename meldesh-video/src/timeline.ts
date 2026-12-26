import type { Lang } from './i18n';
import { FPS } from './theme';

const s = (sec: number) => Math.round(sec * FPS);
export const TOTAL = s(60);
export const TAIL = 30; // har sahna keyingisi ochilib bo'lguncha orqada turadi

export const SCENES = [
  { id: 'hook', from: s(0), to: s(5) },
  { id: 'logo', from: s(5), to: s(12) },
  { id: 'signup', from: s(12), to: s(18) },
  { id: 'route', from: s(18), to: s(25) },
  { id: 'quiz', from: s(25), to: s(34) },
  { id: 'coins', from: s(34), to: s(40) },
  { id: 'awards', from: s(40), to: s(46) },
  { id: 'zukko', from: s(46), to: s(55) },
  { id: 'final', from: s(55), to: s(60) },
] as const;

/** Ovoz jumlalari: [fayl, boshlanish soniyasi, davomiyligi]. Qirg'izcha ovoz tayyor bo'lsa, `ky` ga shu tartibda yoziladi. */
export const VOICE: Record<Lang, [string, number, number][]> = {
  uz: [
    ['01', 0.5, 1.98], ['02', 2.62, 2.72], ['03', 5.75, 4.59], ['04', 12.3, 3.16], ['05', 18.5, 2.14],
    ['06', 25.35, 2.68], ['07', 28.45, 2.13], ['08', 31.1, 1.78], ['09', 34.2, 1.07], ['10', 35.55, 1.4], ['11', 39.55, 1.9],
    ['12', 41.95, 1.39], ['13', 43.5, 2.17], ['14', 46.35, 2.15], ['15', 48.95, 1.25], ['16', 50.55, 1.87], ['17', 52.5, 2.62],
    ['18', 55.25, 1.7], ['19', 57.05, 2.76],
  ],
  ky: [],
};

/** Ovoz effektlari: [fayl, soniya, balandlik] — hammasi sahnalardagi harakat bilan bir kadrda */
export const SFX: [string, number, number][] = [
  // 1. sharlar
  ['swish', 0.02, 0.3], ['pop', 0.8, 0.95], ['hop', 0.86, 0.3], ['stamp', 1.28, 0.45], ['pop', 2.5, 0.45], ['sparkle', 0.9, 0.25], ['pop', 2.95, 0.4], ['hop', 3.3, 0.3],
  // 2. logotip
  ['logo', 4.62, 0.65], ['whoosh', 6.65, 0.45], ['swish', 7.25, 0.35], ['hop', 9.6, 0.25],
  // 3. ro'yxatdan o'tish
  ['swish', 11.65, 0.3], ['click', 12.1, 0.6],
  ...Array.from({ length: 5 }, (_, i): [string, number, number] => [`key${(i % 3) + 1}`, 12.45 + i * 0.1, 0.5]),
  ...Array.from({ length: 11 }, (_, i): [string, number, number] => [`key${(i % 3) + 1}`, 13.0 + i * 0.055, 0.42]),
  ['click', 13.72, 0.4], ['click', 13.84, 0.4], ['click', 13.96, 0.4], ['key1', 14.1, 0.45], ['key2', 14.2, 0.45], ['key3', 14.3, 0.45],
  ['hop', 14.55, 0.4], ...Array.from({ length: 9 }, (_, i): [string, number, number] => [`key${(i % 3) + 1}`, 14.75 + i * 0.1, 0.55]),
  ['pop', 14.95, 0.3], ['click', 17.2, 0.7], ['correct', 17.25, 0.35],
  // 4. karvon yo'li
  ['whoosh', 17.85, 0.4], ['unlock', 19.4, 0.7], ['unlock', 21.6, 0.7], ['unlock', 23.75, 0.75],
  // 5. savollar
  ['swish', 24.9, 0.4],
  ...Array.from({ length: 18 }, (_, i): [string, number, number] => [i % 2 ? 'tock' : 'tick', 25.25 + i * 0.5, i > 11 ? 0.62 : 0.4]),
  ['click', 27.35, 0.8], ['swish', 27.85, 0.35], ['click', 30.35, 0.8], ['swish', 30.85, 0.35], ['click', 33.2, 0.8],
  // 6. tangalar
  ['whoosh', 33.75, 0.4], ['coins', 34.65, 0.6], ['coin', 34.7, 0.5], ['coin', 35.3, 0.35], ['coin', 36.0, 0.35], ['correct', 36.72, 0.6], ['pop', 36.75, 0.4], ['sparkle', 36.8, 0.3], ['hop', 37.1, 0.25],
  // 7. mukofotlar
  ['whoosh', 39.75, 0.35], ['stamp', 40.35, 0.5], ['stamp', 40.62, 0.55], ['stamp', 40.9, 0.65], ['victory', 40.95, 0.55], ['paper', 41.85, 0.6], ['stamp', 42.55, 0.5], ['paper', 43.4, 0.5], ['sparkle', 43.7, 0.25],
  // 8. Zukko
  ['sparkle', 46.0, 0.55], ['swish', 45.85, 0.3], ['paper', 46.2, 0.35], ['pop', 48.35, 0.35],
  ...Array.from({ length: 5 }, (_, i): [string, number, number] => ['pop', 49.15 + i * 0.13, 0.28]), ['correct', 50.0, 0.55], ['pop', 50.05, 0.3],
  ['heart', 50.95, 0.5], ['heart', 51.25, 0.5], ['heart', 51.55, 0.5], ['heart', 51.85, 0.3], ['swish', 52.3, 0.3], ['click', 53.15, 0.75], ['click', 54.05, 0.75],
  // 9. final
  ['whoosh', 54.8, 0.4], ['fanfare', 55.1, 0.6], ['hop', 55.75, 0.3], ['sparkle', 56.2, 0.2],
];
