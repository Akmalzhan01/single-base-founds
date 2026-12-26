import { AbsoluteFill } from 'remotion';
import { C, FONT } from '../theme';
import { clamp, lin, mix, outCubic, ramp, rnd, SPR, useAnim } from '../lib/anim';
import { interpolate } from 'remotion';

const star = (r: number, k = 0.46) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5; const R = i % 2 ? r * k : r; return `${(R * Math.cos(a)).toFixed(2)},${(R * Math.sin(a)).toFixed(2)}`; }).join(' ');
export const Star = ({ size, color = '#FFC83D', edge = '#E5A214', style }: { size: number; color?: string; edge?: string; style?: React.CSSProperties }) => (
  <svg width={size} height={size} viewBox="-50 -50 100 100" style={{ overflow: 'visible', ...style }}>
    <polygon points={star(44)} fill={edge} stroke={edge} strokeWidth="9" strokeLinejoin="round" transform="translate(0 5)" />
    <polygon points={star(44)} fill={color} stroke={color} strokeWidth="9" strokeLinejoin="round" />
    <path d="M-22 -12L-6 -16" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".75" />
  </svg>
);

/** Parallaks fon: rangli gradient, sekin suzuvchi doiralar, qo'chqor muyuz naqshlari va "?" */
export function Backdrop({ from, to, accent = '#fff', speed = 1, tone = 0.12, offset = 0 }: { from: string; to: string; accent?: string; speed?: number; tone?: number; offset?: number }) {
  const a = useAnim();
  const { W, H } = a;
  const f = a.f + offset;
  const items = Array.from({ length: 22 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(120% 90% at 50% 35%, ${from} 0%, ${to} 100%)`, overflow: 'hidden' }}>
      {items.map((i) => {
        const d = 0.3 + rnd(i + 3) * 0.9;            // chuqurlik: yaqinlari tezroq suriladi
        const s = mix(46, 190, d * d) * (H > W ? 0.8 : 1);
        const x = ((rnd(i) * 1.3 * W - f * d * 1.1 * speed) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15;
        const y = rnd(i + 40) * H + Math.sin(f / 70 + i) * 22 * d;
        const kind = i % 4;
        return (
          <div key={i} style={{ position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s, opacity: tone * (0.5 + d * 0.6), transform: `rotate(${Math.sin(f / 90 + i * 2) * 14}deg)` }}>
            <svg viewBox="0 0 100 100" width={s} height={s}>
              {kind === 0 && <circle cx="50" cy="50" r="42" fill="none" stroke={accent} strokeWidth="11" />}
              {kind === 1 && <path d="M50 92V54C50 22 14 18 14 42c0 16 20 16 20 2M50 54c0-32 36-36 36-12 0 16-20 16-20 2" fill="none" stroke={accent} strokeWidth="10" strokeLinecap="round" />}
              {kind === 2 && <text x="50" y="82" textAnchor="middle" fontFamily={FONT} fontWeight="900" fontSize="92" fill={accent}>?</text>}
              {kind === 3 && <polygon points={star(44)} transform="translate(50 52)" fill={accent} />}
            </svg>
          </div>
        );
      })}
    </AbsoluteFill>
  );
}

/** Aylanuvchi nurlar */
export const Rays = ({ x, y, color, opacity = 0.35, n = 14, speed = 0.12 }: { x: number; y: number; color: string; opacity?: number; n?: number; speed?: number }) => {
  const { f, W, H } = useAnim();
  const R = Math.hypot(W, H);
  const step = 360 / n;
  return <div style={{ position: 'absolute', left: x - R, top: y - R, width: 2 * R, height: 2 * R, opacity, transform: `rotate(${f * speed}deg)`, background: `repeating-conic-gradient(${color} 0deg ${step / 2}deg, transparent ${step / 2}deg ${step}deg)`, maskImage: 'radial-gradient(circle, #000 0%, transparent 62%)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 62%)' }} />;
};

const CONF = [C.green, C.sun, C.sky, C.berry, '#fff'];
/** Konfetti portlashi: fizika formulasi bilan, har kadr alohida hisoblanadi */
export function Confetti({ x, y, at, n = 70, power = 1, seed = 1, life = 150, spread = 1 }: { x: number; y: number; at: number; n?: number; power?: number; seed?: number; life?: number; spread?: number }) {
  const { f } = useAnim();
  const k = f - at;
  if (k < 0 || k > life) return null;
  const s = k / 60;
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      {Array.from({ length: n }, (_, i) => {
        const a = -Math.PI / 2 + (rnd(seed * 100 + i) - 0.5) * 2.6 * spread;
        const v = (500 + rnd(seed * 200 + i) * 1100) * power;
        const drag = (1 - Math.exp(-2.1 * s)) / 2.1;
        const px = Math.cos(a) * v * drag + Math.sin(s * 5 + i) * 16;
        const py = Math.sin(a) * v * drag + 430 * s * s * 0.62;
        const w = 12 + rnd(seed + i * 3) * 14;
        const o = interpolate(k, [0, life * 0.7, life], [1, 1, 0], clamp);
        return <div key={i} style={{ position: 'absolute', left: px, top: py, width: w, height: i % 3 === 0 ? w : w * 0.55, borderRadius: i % 3 === 0 ? '50%' : 3, background: CONF[i % CONF.length], opacity: o, transform: `rotate(${i * 47 + k * (4 + (i % 5) * 2)}deg) rotateX(${k * (9 + (i % 4) * 3)}deg)` }} />;
      })}
    </div>
  );
}

/** Yulduzlar portlashi */
export function StarBurst({ x, y, at, n = 14, r = 420, size = 70, seed = 1 }: { x: number; y: number; at: number; n?: number; r?: number; size?: number; seed?: number }) {
  const { f } = useAnim();
  const k = f - at;
  if (k < 0 || k > 70) return null;
  const out = ramp(k, 0, 46, outCubic);
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + rnd(seed + i) * 0.5;
        const d = r * (0.55 + rnd(seed * 7 + i) * 0.6) * out;
        const s = size * (0.5 + rnd(seed * 3 + i) * 0.8);
        const life = interpolate(k, [0, 8, 44, 70], [0.2, 1, 1, 0], clamp);
        return <Star key={i} size={s} style={{ position: 'absolute', left: Math.cos(a) * d - s / 2, top: Math.sin(a) * d - s / 2 + k * k * 0.05, transform: `scale(${life}) rotate(${k * (i % 2 ? 6 : -6)}deg)` }} />;
      })}
    </div>
  );
}

/** Bosish to'lqini va barmoq */
export function Tap({ x, y, at, size = 90, color = C.green, finger = true }: { x: number; y: number; at: number; size?: number; color?: string; finger?: boolean }) {
  const { f, sp } = useAnim();
  const k = f - at;
  const come = sp(at - 26, SPR.soft);
  const press = interpolate(k, [-6, 0, 8], [0, 1, 0], clamp);
  const go = ramp(k, 16, 32);
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: 'translateZ(60px)' }}>
      {k >= 0 && k < 34 && [0, 7].map((d) => {
        const q = ramp(k, d, d + 26, outCubic);
        return <div key={d} style={{ position: 'absolute', left: -size * q * 1.3, top: -size * q * 1.3, width: size * q * 2.6, height: size * q * 2.6, borderRadius: '50%', border: `${8 * (1 - q)}px solid ${color}`, opacity: 1 - q, boxSizing: 'border-box' }} />;
      })}
      {finger && k > -26 && go < 1 && (
        <svg width={size * 1.5} height={size * 1.5} viewBox="0 0 100 100" style={{ position: 'absolute', left: -size * 0.5, top: -size * 0.12, opacity: Math.min(1, come * 2) * (1 - go), transform: `translate(${(1 - come) * 160 + go * 60}px,${(1 - come) * 220 + go * 120}px) scale(${1 - press * 0.16})`, transformOrigin: '33% 10%', filter: 'drop-shadow(0 10px 12px rgba(12,61,37,.35))' }}>
          <path d="M27 14c0-9 13-9 13 0v30c2-6 13-6 13 2 2-6 12-5 12 2 3-5 12-3 12 4v18c0 16-9 25-24 25-13 0-19-6-25-16L15 59c-5-9 5-15 12-6z" fill="#fff" stroke={C.pine} strokeWidth="5" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

/** Kirish niqobi: yangi sahna nuqtadan ochiladi (iris) yoki naqshli tasma ortidan suriladi (sweep) */
export function Reveal({ kind, x = 0.5, y = 0.5, color = C.sun, len = 26, children }: { kind: 'iris' | 'sweep' | 'cut'; x?: number; y?: number; color?: string; len?: number; children: React.ReactNode }) {
  const { f, W, H } = useAnim();
  if (kind === 'cut' || f > len + 6) return <AbsoluteFill>{children}</AbsoluteFill>;
  if (kind === 'iris') {
    const far = Math.hypot(Math.max(x, 1 - x) * W, Math.max(y, 1 - y) * H) + 40;
    const r = far * ramp(f, 3, len);
    const ring = far * ramp(f, 0, len - 5);
    return (
      <AbsoluteFill>
        <AbsoluteFill style={{ background: color, clipPath: `circle(${ring}px at ${x * W}px ${y * H}px)` }} />
        <AbsoluteFill style={{ clipPath: `circle(${r}px at ${x * W}px ${y * H}px)` }}>{children}</AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const k = ramp(f, 0, len);
  const sk = H * 0.22;
  const e = mix(-sk - 150, W + sk + 20, k);
  const band = 150;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `polygon(-10px 0, ${e + sk}px 0, ${e - sk}px 100%, -10px 100%)` }}>{children}</AbsoluteFill>
      <AbsoluteFill style={{ clipPath: `polygon(${e + sk}px 0, ${e + sk + band}px 0, ${e - sk + band}px 100%, ${e - sk}px 100%)`, background: C.pine }}>
        <svg width={W} height={H}>
          {Array.from({ length: Math.ceil(H / 92) + 1 }, (_, i) => (
            <g key={i} transform={`translate(${e + sk + band / 2 - ((i + 0.5) * 92 * 2 * sk) / H} ${(i + 0.5) * 92}) scale(.72)`}>
              <path d="M0 42V4C0-28-36-32-36-8c0 16 20 16 20 2M0 4c0-32 36-36 36-12 0 16-20 16-20 2" fill="none" stroke={i % 2 ? C.green : C.sun} strokeWidth="10" strokeLinecap="round" />
            </g>
          ))}
        </svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

export const Coin2D = ({ size, spin = 0, style }: { size: number; spin?: number; style?: React.CSSProperties }) => (
  <svg viewBox="0 0 48 48" width={size} height={size} style={{ overflow: 'visible', transform: `rotateY(${spin}deg)`, ...style }}>
    <circle cx="24" cy="25.5" r="21" fill="#D08F0B" /><circle cx="24" cy="23" r="21" fill="#FFC83D" />
    <circle cx="24" cy="23" r="15.5" fill="none" stroke="#F6B92B" strokeWidth="3" />
    <path d="M24 12.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L24 28.6l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="#fff" stroke="#E5A214" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M11 17a14 14 0 0 1 9-8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".7" />
  </svg>
);

/** Gap pufagi (saytdagi .speech uslubida) */
export function Bubble({ text, at, out = 1e9, size, x, y, tail = 'left', maxW }: { text: string; at: number; out?: number; size: number; x: number; y: number; tail?: 'left' | 'right'; maxW: number }) {
  const { f, sp } = useAnim();
  const k = sp(at, SPR.pop) * (1 - ramp(f, out, out + 10, lin));
  if (k <= 0) return null;
  return (
    <div style={{ position: 'absolute', left: x, top: y, maxWidth: maxW, width: 'max-content', transform: `scale(${k}) rotate(${(1 - k) * -8}deg)`, transformOrigin: tail === 'left' ? '0 100%' : '100% 100%', background: '#fff', color: C.pine, border: `4px solid ${C.line}`, borderRadius: size * 0.75, [tail === 'left' ? 'borderBottomLeftRadius' : 'borderBottomRightRadius']: size * 0.18, padding: `${size * 0.42}px ${size * 0.7}px`, fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.15, boxShadow: `0 ${size * 0.16}px 0 ${C.line}, 0 24px 40px rgba(12,61,37,.22)` }}>{text}</div>
  );
}
