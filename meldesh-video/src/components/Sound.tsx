import { Audio, interpolate, Sequence, staticFile } from 'remotion';
import { SFX, TOTAL, VOICE } from '../timeline';
import type { Lang } from '../i18n';
import { FPS } from '../theme';

const MASTER = 0.6; // aralashtirishda zaxira qoldiramiz; yakuniy balandlikni tools/render.mjs beradi
const LOUD = 0.44;
const DUCK = 0.17;

/** Musiqa ovoz gapirganda ohista pasayadi, pauzada ko'tariladi */
const musicVolume = (lang: Lang) => (f: number) => {
  let v = LOUD;
  for (const [, at, d] of VOICE[lang]) {
    const a = at * FPS;
    const b = (at + d) * FPS;
    const k = interpolate(f, [a - 14, a - 2, b, b + 20], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    v = Math.min(v, LOUD + (DUCK - LOUD) * k);
  }
  return v * MASTER;
};

export function Sound({ lang }: { lang: Lang }) {
  return (
    <>
      <Audio src={staticFile('audio/music.mp3')} volume={musicVolume(lang)} />
      {VOICE[lang].map(([name, at, d]) => (
        <Sequence key={name} name={`ovoz ${name}`} from={Math.round(at * FPS)} durationInFrames={Math.ceil(d * FPS) + 6} layout="none">
          <Audio src={staticFile(`audio/vo/${lang}/${name}.mp3`)} volume={MASTER} />
        </Sequence>
      ))}
      {SFX.map(([name, at, vol], i) => {
        const from = Math.round(at * FPS);
        return (
          <Sequence key={i} name={`fx ${name}`} from={from} durationInFrames={Math.min(230, TOTAL - from)} layout="none">
            <Audio src={staticFile(`audio/${name}.mp3`)} volume={vol * MASTER} />
          </Sequence>
        );
      })}
    </>
  );
}
