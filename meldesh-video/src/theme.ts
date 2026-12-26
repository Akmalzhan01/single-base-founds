import cyr800 from '@fontsource/nunito/files/nunito-cyrillic-800-normal.woff2';
import cyr900 from '@fontsource/nunito/files/nunito-cyrillic-900-normal.woff2';
import cyx800 from '@fontsource/nunito/files/nunito-cyrillic-ext-800-normal.woff2';
import cyx900 from '@fontsource/nunito/files/nunito-cyrillic-ext-900-normal.woff2';
import lat800 from '@fontsource/nunito/files/nunito-latin-800-normal.woff2';
import lat900 from '@fontsource/nunito/files/nunito-latin-900-normal.woff2';

export const C = {
  green: '#009746', pine: '#0C3D25', sun: '#F6B92B', sky: '#2F8FD8', berry: '#E2465A', wool: '#F1F8FC',
  sunDark: '#C27F08', skyDark: '#1C6CB0', greenDark: '#00702F', berryDark: '#A92A3D', line: '#D5E4EC', white: '#fff',
};
export const FONT = 'Nunito, sans-serif';
export const FPS = 60;

const files: [string, string][] = [['800', cyr800], ['900', cyr900], ['800', cyx800], ['900', cyx900], ['800', lat800], ['900', lat900]];
const RANGE = ['U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', 'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F', 'U+0000-00FF,U+0131,U+2000-206F,U+2122,U+2212'];
let ready: Promise<void> | null = null;
/** Nunito shu loyihaning ichidan yuklanadi, internet kerak emas */
export const loadFonts = () => {
  ready ??= Promise.all(files.map(async ([weight, url], i) => {
    const f = new FontFace('Nunito', `url(${url}) format('woff2')`, { weight, unicodeRange: RANGE[Math.floor(i / 2)] });
    document.fonts.add(await f.load());
  })).then(() => undefined);
  return ready;
};
