import { useEffect, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, Sequence } from 'remotion';
import { Sound } from './components/Sound';
import { Reveal } from './components/Fx';
import { S1Hook } from './scenes/S1Hook';
import { S2Logo } from './scenes/S2Logo';
import { S3Signup } from './scenes/S3Signup';
import { S4Route } from './scenes/S4Route';
import { S5Quiz } from './scenes/S5Quiz';
import { S6Coins } from './scenes/S6Coins';
import { S7Awards } from './scenes/S7Awards';
import { S8Zukko } from './scenes/S8Zukko';
import { S9Final } from './scenes/S9Final';
import { SCENES, TAIL, TOTAL } from './timeline';
import { C, loadFonts } from './theme';
import type { Lang } from './i18n';

type RevealProps = Omit<React.ComponentProps<typeof Reveal>, 'children'>;
const VIEW: Record<(typeof SCENES)[number]['id'], [React.FC<{ lang: Lang }>, RevealProps]> = {
  hook: [S1Hook, { kind: 'cut' }],
  logo: [S2Logo, { kind: 'iris', x: 0.5, y: 0.45, color: C.green }],
  signup: [S3Signup, { kind: 'cut' }], // telefon oldingi sahnadan uzilmay davom etadi
  route: [S4Route, { kind: 'sweep' }],
  quiz: [S5Quiz, { kind: 'iris', x: 0.84, y: 0.55, color: C.sky }],
  coins: [S6Coins, { kind: 'iris', x: 0.25, y: 0.5, color: C.sun }],
  awards: [S7Awards, { kind: 'iris', x: 0.5, y: 0.5, color: C.green }],
  zukko: [S8Zukko, { kind: 'sweep' }],
  final: [S9Final, { kind: 'iris', x: 0.5, y: 0.6, color: C.green }],
};

export function Meldesh({ lang }: { lang: Lang }) {
  const [ok, setOk] = useState(false);
  const [handle] = useState(() => delayRender('Nunito'));
  useEffect(() => {
    loadFonts().then(() => { setOk(true); continueRender(handle); });
  }, [handle]);
  return (
    <AbsoluteFill style={{ background: C.wool }}>
      {ok && SCENES.map(({ id, from, to }) => {
        const [Scene, reveal] = VIEW[id];
        return (
          <Sequence key={id} name={id} from={from} durationInFrames={Math.min(to + TAIL, TOTAL) - from}>
            <Reveal {...reveal}><Scene lang={lang} /></Reveal>
          </Sequence>
        );
      })}
      <Sound lang={lang} />
    </AbsoluteFill>
  );
}
