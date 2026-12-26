import { Img, staticFile } from 'remotion';
import { C } from '../theme';
import type { Lang } from '../i18n';

export const ui = (lang: Lang, name: string) => staticFile(`ui/${lang}/${name}.jpg`);
export const PHONE_RATIO = 844 / 390;

/** Sayt ekrani (390 birlik kenglik). scroll — sayt piksellarida. */
export function Screen({ lang, name, w, scroll = 0, style }: { lang: Lang; name: string; w: number; scroll?: number; style?: React.CSSProperties }) {
  return <Img src={ui(lang, name)} style={{ position: 'absolute', left: 0, top: 0, width: w, height: 'auto', transform: `translateY(${(-scroll * w) / 390}px)`, ...style }} />;
}

/** Hajmli telefon: haqiqiy qalinlik (qatlamlar), yaltirash va soya. children — ekran ustidagi narsalar (0,0 = ekran burchagi). */
export function Phone({ w, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0, scale = 1, children, over, glare = 0.5, style }: {
  w: number; rx?: number; ry?: number; rz?: number; x?: number; y?: number; z?: number; scale?: number;
  children?: React.ReactNode; over?: React.ReactNode; glare?: number; style?: React.CSSProperties;
}) {
  const h = w * PHONE_RATIO;
  const b = w * 0.034;
  const R = w * 0.15;
  const T = Math.round(w * 0.075);
  const layers = 7;
  return (
    <div style={{ position: 'absolute', width: w + 2 * b, height: h + 2 * b, marginLeft: -(w / 2 + b), marginTop: -(h / 2 + b), transformStyle: 'preserve-3d', transform: `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${scale})`, ...style }}>
      <div style={{ position: 'absolute', inset: '3% 2% -4%', borderRadius: R, background: 'rgba(12,61,37,.5)', filter: `blur(${w * 0.09}px)`, transform: `translateZ(${-T * 3}px) translateY(${w * 0.09}px)` }} />
      {Array.from({ length: layers }, (_, i) => (
        <div key={i} style={{ position: 'absolute', inset: 0, borderRadius: R, background: i === 0 ? '#0a2a1b' : i % 2 ? '#c9d6dc' : '#aebfc7', transform: `translateZ(${-T + (i * T) / layers}px)` }} />
      ))}
      <div style={{ position: 'absolute', inset: 0, borderRadius: R, background: '#0b1f16', boxShadow: `inset 0 0 0 ${w * 0.006}px #dfe9ee` }} />
      <div style={{ position: 'absolute', left: b, top: b, width: w, height: h, borderRadius: R - b, overflow: 'hidden', background: C.wool }}>
        {children}
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, rgba(255,255,255,${0.34 * glare}) 0%, rgba(255,255,255,0) 32%)`, transform: `translateX(${ry * -1.2}px)` }} />
      </div>
      {over && <div style={{ position: 'absolute', left: b, top: b, width: w, height: h, transformStyle: 'preserve-3d' }}>{over}</div>}
    </div>
  );
}

/** Kompyuter (monitor + tag'lik) 16:9 */
export function Desktop({ w, lang, name = 'desk', rx = 0, ry = 0, x = 0, y = 0, z = 0, scale = 1, style }: {
  w: number; lang: Lang; name?: string; rx?: number; ry?: number; x?: number; y?: number; z?: number; scale?: number; style?: React.CSSProperties;
}) {
  const h = (w * 9) / 16;
  const b = w * 0.016;
  return (
    <div style={{ position: 'absolute', width: w + 2 * b, height: h + 2 * b, marginLeft: -(w / 2 + b), marginTop: -(h / 2 + b), transformStyle: 'preserve-3d', transform: `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) scale(${scale})`, ...style }}>
      <div style={{ position: 'absolute', left: '39%', top: '96%', width: '22%', height: '20%', background: 'linear-gradient(#93a7b0,#d5e0e5)', clipPath: 'polygon(16% 0,84% 0,100% 100%,0 100%)', transform: 'translateZ(-16px)' }} />
      <div style={{ position: 'absolute', left: '29%', top: '114%', width: '42%', height: '4.5%', borderRadius: 99, background: 'linear-gradient(#eef4f7,#a9bbc4)', boxShadow: '0 26px 34px rgba(12,61,37,.35)' }} />
      {[-18, -12, -6].map((d) => <div key={d} style={{ position: 'absolute', inset: 0, borderRadius: w * 0.022, background: '#b9c8cf', transform: `translateZ(${d}px)` }} />)}
      <div style={{ position: 'absolute', inset: 0, borderRadius: w * 0.022, background: '#0b1f16', boxShadow: '0 40px 70px rgba(12,61,37,.35)' }} />
      <div style={{ position: 'absolute', left: b, top: b, width: w, height: h, borderRadius: w * 0.01, overflow: 'hidden' }}>
        <Img src={ui(lang, name)} style={{ width: w, height: h, display: 'block' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(118deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,0) 30%)' }} />
      </div>
    </div>
  );
}

/** 3D sahna: perspektiva va kamera */
export function Space({ children, persp = 1800, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }: { children: React.ReactNode; persp?: number; x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number }) {
  return (
    <div style={{ position: 'absolute', inset: 0, perspective: persp }}>
      <div style={{ position: 'absolute', inset: 0, transformStyle: 'preserve-3d', transform: `translate3d(${x}px,${y}px,${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)` }}>{children}</div>
    </div>
  );
}
export const At = ({ x, y, z = 0, children, style }: { x: number; y: number; z?: number; children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ position: 'absolute', left: x, top: y, transformStyle: 'preserve-3d', transform: `translateZ(${z}px)`, ...style }}>{children}</div>
);
