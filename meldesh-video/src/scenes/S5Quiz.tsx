import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import { Backdrop, Tap } from '../components/Fx';
import { At, Phone, Screen, Space, ui } from '../components/Device';
import { Kinetic } from '../components/Kinetic';
import { Camel3D } from '../three/Camel3D';
import { RECTS, type Rect } from '../lib/ui';
import { clamp, hopAt, inCubic, mix, outCubic, ramp, SPR, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C, FONT } from '../theme';

// Har savol: [chiqish kadri, bosish kadri, ketish kadri, taymerning boshlanishi]
const Q: [number, number, number, number][] = [[4, 141, 168, 30], [172, 321, 348, 24], [352, 492, 600, 7]];

/** Saytdagi TimerRing (Stage.jsx) — aynan o'sha SVG, vaqti kadrdan hisoblanadi */
function Ring({ size, left, total = 30 }: { size: number; left: number; total?: number }) {
  const secs = Math.max(0, Math.ceil(left));
  const L = 2 * Math.PI * 27;
  const urgent = secs <= 5;
  const beat = urgent ? 1 + 0.09 * Math.max(0, 1 - ((secs - left) % 1) * 3.2) : 1;
  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', transform: `scale(${beat})` }}>
      <svg viewBox="0 0 64 64" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
        <circle cx="32" cy="32" r="27" fill="#fff" stroke={C.line} strokeWidth="6" />
        <circle cx="32" cy="32" r="27" fill="none" strokeWidth="6" strokeLinecap="round" stroke={urgent ? C.berry : C.sky} strokeDasharray={L} strokeDashoffset={L * (1 - left / total)} />
      </svg>
      <span style={{ position: 'relative', fontFamily: FONT, fontWeight: 900, fontSize: size * 0.35, color: urgent ? C.berryDark : C.skyDark, fontVariantNumeric: 'tabular-nums' }}>{secs}</span>
    </div>
  );
}

const M = 14; // kesim atrofidagi hoshiya (sayt pikselida)
const Cut = ({ src, r, s, style }: { src: string; r: Rect; s: number; style?: React.CSSProperties }) => (
  <Img src={src} style={{ position: 'absolute', left: -M * s, top: -M * s, width: (r[2] + 2 * M) * s, height: (r[3] + 2 * M) * s, ...style }} />
);

export function S5Quiz({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const pw = v ? 330 : 400;
  const ps = pw / 390;
  const i = f < Q[1][0] - 2 ? 0 : f < Q[2][0] - 2 ? 1 : 2;
  const cs = v ? 2.12 : 1.78;                       // uchib chiqqan kartochkalar masshtabi
  const cx = v ? W * 0.5 : W * 0.6;
  const cy = v ? H * 0.665 : H * 0.575;
  const px = v ? W * 0.23 : W * 0.17;
  const py = v ? H * 0.21 : H * 0.53;
  const camel = v ? 490 : 430;
  const timeLeft = (q: number) => Q[q][3] - Math.max(0, Math.min(f, Q[q][1]) - Q[q][0]) / 60;
  return (
    <AbsoluteFill>
      <Backdrop from="#5BB4F0" to="#1B66A8" accent="#fff" tone={0.13} speed={1.6} />
      <Space persp={1900} ry={Math.sin(t * 1.1) * 1.6} rx={Math.cos(t * 0.9) * 1}>
        <At x={px} y={py}>
          <Phone w={pw} rx={4} ry={18 + Math.sin(t * 1.3) * 3} scale={0.92 + 0.08 * sp(0, SPR.soft)} over={
            <div style={{ position: 'absolute', left: RECTS[lang].quiz[i].timer![0][0] * ps, top: RECTS[lang].quiz[i].timer![0][1] * ps }}><Ring size={64 * ps} left={timeLeft(i)} /></div>
          }>
            {Q.map((_, q) => {
              const come = q === 0 ? 1 : ramp(f, Q[q][0] - 2, Q[q][0] + 14);
              if (f < Q[q][0] - 3 && q > 0) return null;
              return (
                <div key={q} style={{ position: 'absolute', inset: 0, transform: `translateX(${(1 - come) * 100}%)` }}>
                  <Screen lang={lang} name={`q${q + 1}-${f >= Q[q][1] ? 'on' : 't0'}`} w={pw} />
                </div>
              );
            })}
          </Phone>
        </At>
        {Q.map(([at, tap, out], q) => {
          if (f < at - 2 || f > out + 26) return null;
          const R = RECTS[lang].quiz[q];
          const L = R.fs![0];
          const opts = R.opt!;
          const top = L[1];
          const blockH = (opts[3][1] + opts[3][3] - top) * cs;
          const x = (n: number) => { // telefondan uchib chiqadi → joylashadi → chapga ketadi
            const k = sp(at + 6 + n * 5, SPR.soft);
            const o = ramp(f, out + n * 2, out + 16 + n * 2, inCubic);
            return { k, o };
          };
          const base = (n: number, r: Rect): React.CSSProperties => {
            const { k, o } = x(n);
            return {
              position: 'absolute', left: cx - (358 * cs) / 2 + (r[0] - 16) * cs, top: cy - blockH / 2 + (r[1] - top) * cs, width: r[2] * cs, height: r[3] * cs, transformStyle: 'preserve-3d',
              opacity: Math.min(1, k * 2.2) * (1 - o),
              transform: `translate3d(${mix((px - cx) * 0.9, 0, k) - o * W * 0.5}px, ${mix((py - cy) * 0.6, 0, k) + Math.sin(t * 1.8 + n * 0.8) * 5}px, ${mix(-300, 40 + n * 10, k)}px) rotateY(${mix(70, -7, k) - o * 60}deg) rotateZ(${(1 - k) * (n % 2 ? 10 : -10)}deg) scale(${mix(0.35, 1, k)})`,
            };
          };
          return (
            <div key={q} style={{ transformStyle: 'preserve-3d' }}>
              <div style={base(0, L)}>
                <div style={{ position: 'absolute', inset: `${-20 * cs}px ${-18 * cs}px ${-7 * cs}px`, borderRadius: 26 * cs, background: '#fff', border: `${2 * cs}px solid ${C.line}`, boxShadow: `0 ${5 * cs}px 0 ${C.line}, 0 40px 60px rgba(6,40,70,.3)` }} />
                <Cut src={staticFile(`ui/${lang}/q${q + 1}-legend.png`)} r={L} s={cs} />
                <div style={{ position: 'absolute', right: 0, top: 0 }}><Ring size={64 * cs} left={timeLeft(q)} /></div>
              </div>
              {opts.map((r, n) => {
                const on = n === R.pick && f >= tap;
                const press = n === R.pick ? interpolate(f, [tap - 5, tap, tap + 7, tap + 14], [1, 0.95, 1.05, 1], clamp) : 1;
                const dim = f >= tap && n !== R.pick ? ramp(f, tap, tap + 10, outCubic) * 0.35 : 0;
                return (
                  <div key={n} style={base(n + 1, r)}>
                    <div style={{ position: 'absolute', inset: 0, transform: `scale(${press})`, opacity: 1 - dim, filter: 'drop-shadow(0 22px 24px rgba(6,40,70,.24))' }}>
                      {n !== R.pick && <Cut src={staticFile(`ui/${lang}/q${q + 1}-o${n}.png`)} r={r} s={cs} />}
                      {n === R.pick && (
                        <div style={{ position: 'absolute', left: 0, top: 0, width: r[2] * cs, height: (r[3] + 4) * cs, borderRadius: 20 * cs, overflow: 'hidden' }}>
                          <Img src={ui(lang, `q${q + 1}-${on ? 'on' : 't0'}`)} style={{ position: 'absolute', width: 390 * cs, left: -r[0] * cs, top: -r[1] * cs }} />
                        </div>
                      )}
                    </div>
                    {n === R.pick && <Tap x={r[2] * cs * 0.62} y={r[3] * cs * 0.5} at={tap} size={120} color={C.sun} />}
                  </div>
                );
              })}
            </div>
          );
        })}
      </Space>
      <div style={{ position: 'absolute', ...(v ? { right: 40, top: 120, width: 600, textAlign: 'center' } : { left: cx - 380, width: 760, top: 22, textAlign: 'center' }) }}>
        {T.quiz.map((word, q) => f > Q[q][0] + 4 && f < Q[q][2] + 24 && (
          <Kinetic key={word} text={word} at={Q[q][0] + 8} out={q < 2 ? Q[q][2] - 4 : undefined} size={v ? 150 : 128} depth={11} color={[C.white, C.sun, C.white][q]} edge={C.pine} style={{ position: 'absolute', left: 0, right: 0 }} />
        ))}
      </div>
      <Camel3D
        size={camel}
        style={{ left: v ? W * 0.5 : W - camel * 0.93, top: v ? H * 0.158 : H - camel * 0.98 }}
        pose={(tt, fr) => ({
          heading: -2.35 + Math.sin(tt) * 0.06, look: [-0.1, Math.sin(tt * 1.7) * 0.05 + 0.14], tilt: Math.sin(tt * 1.2) * 0.1,
          hop: Q.reduce((n, [, tap]) => n + hopAt(fr, tap + 4, 24, 0.55), 0), hatY: Q.reduce((n, [, tap]) => n + hopAt(fr, tap + 9, 24, 0.22), 0),
        })}
      />
    </AbsoluteFill>
  );
}
