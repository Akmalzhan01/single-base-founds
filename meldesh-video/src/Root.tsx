import { Composition } from 'remotion';
import { Meldesh } from './Meldesh';
import { Sound } from './components/Sound';
import { TOTAL } from './timeline';
import { FPS } from './theme';

const LIST = [
  { id: 'Meldesh-UZ', lang: 'uz', width: 1920, height: 1080 },
  { id: 'Meldesh-KY', lang: 'ky', width: 1920, height: 1080 },
  { id: 'Meldesh-UZ-Vertical', lang: 'uz', width: 1080, height: 1920 },
  { id: 'Meldesh-KY-Vertical', lang: 'ky', width: 1080, height: 1920 },
] as const;

export const Root = () => (
  <>
    {LIST.map(({ id, lang, width, height }) => (
      <Composition key={id} id={id} component={Meldesh} defaultProps={{ lang }} width={width} height={height} fps={FPS} durationInFrames={TOTAL} />
    ))}
    {/* faqat ovoz: tools/render.mjs shundan yakuniy ovozni yig'adi */}
    {(['uz', 'ky'] as const).map((lang) => (
      <Composition key={lang} id={`Ovoz-${lang.toUpperCase()}`} component={Sound} defaultProps={{ lang }} width={320} height={180} fps={FPS} durationInFrames={TOTAL} />
    ))}
  </>
);
