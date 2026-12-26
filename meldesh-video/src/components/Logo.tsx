import { Img, staticFile } from 'remotion';
import { C } from '../theme';

/** «Караван Ихлас» jamg'armasi belgisi: aylanib chiqadigan tanga ko'rinishida */
export const Emblem = ({ size, spin = 0, scale = 1, style }: { size: number; spin?: number; scale?: number; style?: React.CSSProperties }) => (
  <div style={{ width: size, height: size, perspective: size * 4, ...style }}>
    <div style={{ width: size, height: size, transformStyle: 'preserve-3d', transform: `scale(${scale}) rotateY(${spin}deg)` }}>
      {Array.from({ length: 6 }, (_, i) => <div key={i} style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: C.greenDark, transform: `translateZ(${-14 + i * 2.6}px)` }} />)}
      <Img src={staticFile('logo.png')} style={{ position: 'absolute', inset: 0, width: size, height: size, borderRadius: '50%', boxShadow: `0 0 0 ${size * 0.035}px #fff` }} />
    </div>
  </div>
);
