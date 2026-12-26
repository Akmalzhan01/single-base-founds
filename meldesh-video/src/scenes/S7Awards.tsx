import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import { Backdrop, Confetti, Rays, StarBurst } from '../components/Fx';
import { At, Space, ui } from '../components/Device';
import { Kinetic } from '../components/Kinetic';
import { Camel3D } from '../three/Camel3D';
import { RECTS } from '../lib/ui';
import { clamp, hopAt, inOut, mix, outCubic, ramp, SPR, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C } from '../theme';

const MX = 14; // kesim hoshiyasi: yon va tepa-past
const MY = 40;
const RISE = [38, 54, 21]; // 2-, 1-, 3-o'rin: avval 3, keyin 2, oxirida 1
const PAPER = 1521 / 1075;

/** Qog'oz: uch bo'lakka buklangan holda keladi va ochiladi */
function Paper({ src, w, at }: { src: string; w: number; at: number }) {
  const { f, sp } = useAnim();
  const h = w / PAPER;
  const p = h / 3;
  const open = sp(at + 12, { damping: 15, stiffness: 90, mass: 1 });
  const strip = (i: number) => (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', backfaceVisibility: 'hidden' }}>
      <Img src={src} style={{ position: 'absolute', left: 0, top: -i * p, width: w, height: h }} />
      <div style={{ position: 'absolute', inset: 0, background: '#0C3D25', opacity: i === 1 ? 0 : (1 - open) * 0.45 }} />
    </div>
  );
  const back = <div style={{ position: 'absolute', inset: 0, background: '#FBF6E6', transform: 'rotateY(180deg)', backfaceVisibility: 'hidden' }} />;
  const shine = ramp(f, at + 46, at + 84);
  return (
    <div style={{ position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h, transformStyle: 'preserve-3d', boxShadow: `0 ${40 * open}px ${70 * open}px rgba(0,0,0,${0.4 * open})` }}>
      <div style={{ position: 'absolute', left: 0, top: p, width: w, height: p + 0.5 }}>{strip(1)}</div>
      <div style={{ position: 'absolute', left: 0, top: 0, width: w, height: p + 0.5, transformStyle: 'preserve-3d', transformOrigin: '50% 100%', transform: `rotateX(${(1 - open) * -172}deg)` }}>{strip(0)}{back}</div>
      <div style={{ position: 'absolute', left: 0, top: 2 * p, width: w, height: p, transformStyle: 'preserve-3d', transformOrigin: '50% 0%', transform: `rotateX(${(1 - open) * 168}deg)` }}>{strip(2)}{back}</div>
      {shine > 0 && shine < 1 && (
        <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', transform: 'translateZ(1px)' }}>
          <div style={{ position: 'absolute', top: '-40%', left: `${mix(-40, 120, shine)}%`, width: '18%', height: '180%', background: 'linear-gradient(90deg,rgba(255,255,255,0),rgba(255,244,190,.85),rgba(255,255,255,0))', transform: 'rotate(18deg)' }} />
        </div>
      )}
    </div>
  );
}

export function S7Awards({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const R = RECTS[lang];
  const [bx, by, bw, bh] = R.podium[0];
  const s = v ? 2.42 : 2.08;
  const away = ramp(f, 108, 140, inOut);
  const cert = ramp(f, 196, 226, inOut);
  const stage = sp(4, SPR.soft);
  const dip = sp(110, SPR.soft);
  const crt = sp(204, SPR.soft);
  const dw = v ? 940 : 900;
  const cs = v ? 480 : 470;
  return (
    <AbsoluteFill>
      <Backdrop from="#17734A" to="#0A3220" accent={C.sun} tone={0.1} />
      <Rays x={W * (v ? 0.5 : mix(0.42, 0.6, away))} y={H * 0.44} color={C.sun} opacity={0.4} speed={0.2} n={18} />
      <Space persp={1900} ry={Math.sin(t * 1.1) * 1.5}>
        {/* podium — saytning o'z reyting sahifasidan */}
        <At x={mix(W * (v ? 0.5 : 0.42), v ? W * 0.5 : W * 0.17, away)} y={mix(H * (v ? 0.46 : 0.57), v ? H * 0.72 : H * 0.6, away)} z={mix(0, -420, away)}>
          <div style={{ position: 'absolute', left: (-bw * s) / 2, top: (-bh * s) / 2, width: bw * s, height: bh * s, transformStyle: 'preserve-3d', transform: `rotateX(${mix(50, 5, stage)}deg) rotateY(${mix(0, v ? 0 : 24, away) + Math.sin(t * 1.2) * 3}deg) scale(${mix(0.4, 1, stage)})` }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: 28 * s, overflow: 'hidden', boxShadow: `0 0 0 ${7 * s}px #fff, 0 0 ${120 * ramp(f, 50, 80)}px ${40 * ramp(f, 50, 80)}px rgba(246,185,43,.55), 0 50px 80px rgba(0,0,0,.45)` }}>
              <Img src={ui(lang, 'rating-empty')} style={{ position: 'absolute', width: 390 * s, left: -bx * s, top: -by * s }} />
            </div>
            {[0, 1, 2].map((i) => {
              const [x, y, w, h] = R.blocks[i];
              const k = sp(RISE[i], { damping: 12, stiffness: 150, mass: 0.8 });
              return (
                <div key={i} style={{ position: 'absolute', left: (x - bx) * s, top: (y - by) * s, width: w * s, height: h * s, transformOrigin: '50% 100%', transform: `translateZ(${18 + i * 2}px) scaleY(${k})` }}>
                  <Img src={staticFile(`ui/${lang}/pod-b${i}.png`)} style={{ position: 'absolute', left: -MX * s, top: -MY * s, width: (w + 2 * MX) * s, height: (h + 2 * MY) * s }} />
                </div>
              );
            })}
            {[0, 1, 2].map((i) => {
              const [x, y, w, h] = R.persons[i];
              const k = sp(RISE[i] + 12, SPR.pop);
              return (
                <div key={i} style={{ position: 'absolute', left: (x - bx) * s, top: (y - by) * s, width: w * s, height: h * s, opacity: Math.min(1, k * 2), transform: `translateZ(${i === 1 ? 70 : 44}px) translateY(${(1 - k) * -260 - hopAt(f, 92 + i * 7, 26, 34)}px) scale(${mix(0.5, 1, k)})` }}>
                  <Img src={staticFile(`ui/${lang}/pod-p${i}.png`)} style={{ position: 'absolute', left: -MX * s, top: -MY * s, width: (w + 2 * MX) * s, height: (h + 2 * MY) * s }} />
                </div>
              );
            })}
          </div>
        </At>
        {f >= 202 && (
          <At x={v ? W * 0.5 : mix(W * 1.2, W * 0.66, crt)} y={v ? mix(H * 1.2, H * 0.66, crt) : H * 0.6} z={mix(300, 90, crt)}>
            <div style={{ transformStyle: 'preserve-3d', transform: `rotateY(${mix(-60, v ? 4 : -9, crt) + Math.sin(t * 1.4) * 3}deg) rotateX(6deg) rotateZ(${mix(20, 3, crt)}deg)` }}><Paper src={staticFile(`ui/sertifikat-${lang}.jpg`)} w={dw * (v ? 0.94 : 0.92)} at={204} /></div>
          </At>
        )}
        {f >= 108 && (
          <At x={v ? W * 0.5 : mix(W * 0.62, W * 0.5, cert)} y={v ? mix(H * 0.42, H * 0.36, cert) : mix(H * 0.58, H * 0.47, cert)} z={mix(160, -60, cert)}>
            <div style={{ transformStyle: 'preserve-3d', transform: `translateY(${(1 - dip) * 900}px) rotateY(${mix(40, v ? -4 : -8, dip) + mix(0, 16, v ? 0 : cert) + Math.sin(t * 1.3) * 3}deg) rotateX(${mix(50, 5, dip)}deg) rotateZ(${mix(-16, -2 - cert * 3, dip)}deg)` }}><Paper src={staticFile(`ui/diplom-${lang}.jpg`)} w={dw} at={110} /></div>
          </At>
        )}
      </Space>
      <StarBurst x={W * (v ? 0.5 : 0.42)} y={H * 0.36} at={58} n={18} r={v ? 520 : 620} size={78} seed={21} />
      <Confetti x={W * (v ? 0.5 : 0.42)} y={H * 0.5} at={58} n={90} power={1.2} seed={22} spread={1.6} />
      <Confetti x={W * (v ? 0.5 : 0.62)} y={H * 0.6} at={152} n={60} power={1.1} seed={23} spread={1.7} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: v ? 170 : 34, textAlign: 'center' }}>
        {T.awards.map((word, i) => {
          const at = [10, 116, 212][i];
          const out = [98, 196, undefined][i];
          return f > at - 2 && f < (out ?? 1e9) + 24 && (
            <Kinetic key={word} text={word} at={at} out={out} size={v ? 148 : 140} depth={12} color={i === 1 ? C.sun : C.white} edge="#05210F" stagger={1.6} style={{ position: 'absolute', left: 0, right: 0 }} />
          );
        })}
      </div>
      <Camel3D
        size={cs}
        style={{ left: v ? W * 0.52 : interpolate(f, [104, 140], [W * 0.68, W * 0.03], { ...clamp, easing: inOut }), top: (v ? H * 0.765 : H - cs + 2) + (1 - sp(16, SPR.soft)) * 700 }}
        pose={(tt, fr) => {
          const run = fr > 104 && fr < 140 && !v;
          return {
            walk: run ? 1 : 0, phase: fr * 0.42, heading: run ? Math.PI + 0.1 : mix(-2.4, v ? -2.4 : -0.7, ramp(fr, 104, 146)) + Math.sin(tt) * 0.06,
            hop: run ? 0 : hopAt(fr, 62, 30, 1) + hopAt(fr, 160, 28, 0.8) + hopAt(fr, 252, 28, 0.8) + hopAt(fr, 300, 28, 0.6), hatY: hopAt(fr, 68, 28, 0.4) + hopAt(fr, 256, 26, 0.3), look: [0, 0.14], tilt: Math.sin(tt * 2.2) * 0.07,
          };
        }}
      />
      <div style={{ position: 'absolute', inset: 0, background: '#FFF3C4', opacity: interpolate(f, [54, 58, 72], [0, 0.45, 0], { ...clamp, easing: outCubic }) }} />
    </AbsoluteFill>
  );
}
