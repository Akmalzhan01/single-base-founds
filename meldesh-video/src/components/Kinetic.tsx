import { useAnim, SPR, ramp, inCubic } from '../lib/anim';
import { C, FONT } from '../theme';

/** 3D qalinlikdagi yozuv soyasi */
export const extrude = (color: string, depth: number, blur = 'rgba(12,61,37,.28)') =>
  [...Array.from({ length: depth }, (_, i) => `0 ${i + 1}px 0 ${color}`), `0 ${depth + 8}px ${depth * 2 + 8}px ${blur}`].join(',');

/** Kinetik yozuv: harflar birma-bir pastdan sakrab chiqadi, tugaganda tepaga uchib ketadi */
export function Kinetic({ text, at = 0, out, size, color = C.white, edge = C.pine, depth = 9, stagger = 2.2, style }: {
  text: string; at?: number; out?: number; size: number; color?: string; edge?: string; depth?: number; stagger?: number; style?: React.CSSProperties;
}) {
  const { f, sp } = useAnim();
  if (f < at - 1) return null;
  const chars = [...text];
  return (
    <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: size, lineHeight: 1.05, letterSpacing: '-0.015em', whiteSpace: 'pre', color, textShadow: extrude(edge, depth), perspective: 900, ...style }}>
      {chars.map((ch, i) => {
        const k = sp(at + i * stagger, SPR.pop);
        const o = out === undefined ? 0 : ramp(f, out + i * 0.7, out + i * 0.7 + 14, inCubic);
        return (
          <span key={i} style={{ display: 'inline-block', opacity: Math.min(1, k * 3) * (1 - o), transform: `translateY(${(1 - k) * 0.9 * size - o * size * 0.9}px) rotateX(${(1 - k) * -80}deg) rotate(${(1 - k) * (i % 2 ? 14 : -14)}deg) scale(${0.5 + k * 0.5})` }}>
            {ch === ' ' ? '\u00A0' : ch}
          </span>
        );
      })}
    </div>
  );
}
