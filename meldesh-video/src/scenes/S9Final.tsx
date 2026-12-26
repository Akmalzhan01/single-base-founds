import { AbsoluteFill, interpolate } from 'remotion';
import qrcode from 'qrcode-generator';
import { poseCamel } from '../three/builders';
import { buildWorld, Three } from '../three/World';
import { Confetti, StarBurst } from '../components/Fx';
import { Emblem } from '../components/Logo';
import { extrude, Kinetic } from '../components/Kinetic';
import { clamp, hopAt, mix, outCubic, ramp, useAnim } from '../lib/anim';
import { SITE, TEXT, type Lang } from '../i18n';
import { C, FONT } from '../theme';

const qr = qrcode(0, 'M');
qr.addData(`https://${SITE}`);
qr.make();
const QN = qr.getModuleCount();
const QPATH = Array.from({ length: QN * QN }, (_, i) => (qr.isDark(Math.floor(i / QN), i % QN) ? `M${i % QN} ${Math.floor(i / QN)}h1v1h-1z` : '')).join('');
export const QR = ({ size }: { size: number }) => (
  <svg width={size} height={size} viewBox={`-2 -2 ${QN + 4} ${QN + 4}`} shapeRendering="crispEdges" style={{ display: 'block' }}><rect x="-2" y="-2" width={QN + 4} height={QN + 4} fill="#fff" /><path d={QPATH} fill={C.pine} /></svg>
);

const ARRIVE = 44;
/** Shu kadrdan (56.0 s) keyin manzil va QR-kod mutlaqo qimirlamaydi: 4 soniya */
export const STILL = 58;

export function S9Final({ lang }: { lang: Lang }) {
  const { f, W, H, v } = useAnim();
  const T = TEXT[lang];
  const back = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; // sakrab o'tiradi, oxirida aynan 1
  const card = ramp(f, 22, 50, back);
  const url = ramp(f, 30, STILL - 2, back);
  const q = v ? 370 : 330;
  const urlSize = v ? 65 : 74;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#9FDBFF 0%, #DDF2FF 62%, #E9F8EE 100%)' }}>
      <Three
        width={W}
        height={H}
        setup={(st) => buildWorld(st)}
        update={({ camera }, w, fr) => {
          const t = fr / 60;
          w.ambient(t);
          w.flags.forEach((_, i) => w.setFlag(i, 1, t + 4));
          w.setDone(1);
          const u = mix(0.76, 0.93, ramp(fr, 0, ARRIVE, (x) => x));
          const p = w.place(u);
          const go = fr < ARRIVE;
          const hops = [ARRIVE, 80, 118, 160, 204, 250];
          poseCamel(w.camel, {
            t, walk: go ? 1 : 0, phase: fr * 0.26, heading: go ? w.headingAt(u) - 0.1 : mix(w.headingAt(0.93), -0.95, ramp(fr, ARRIVE, ARRIVE + 16)),
            hop: hops.reduce((a, at, i) => a + hopAt(fr, at, 30, i < 3 ? 0.5 : 0.35), 0), hatY: hops.reduce((a, at) => a + hopAt(fr, at + 6, 28, 0.3), 0), look: [0.05, 0.08], tilt: Math.sin(t * 2.4) * 0.07,
          });
          const cel = ramp(fr, ARRIVE - 4, ARRIVE + 70, outCubic);
          w.prize.cup.rotation.y = cel * Math.PI * 4 + t * 0.6;
          w.prize.cup.position.y = 0.88 + hopAt(fr, ARRIVE, 36, 0.6);
          w.prize.halo.scale.setScalar(2.4 + Math.sin(Math.min(1, cel) * Math.PI) * 2.2 + Math.sin(t * 3) * 0.15);
          const zoom = ramp(fr, 0, 70);
          const cx = v ? 7.2 : 10.2;
          camera.position.set(mix(p.x + 1, cx, zoom), mix(3.1, 3.4, zoom), v ? mix(19, 21, zoom) : mix(10.5, 12.6, zoom));
          camera.lookAt(mix(p.x + 1.2, cx, zoom), v ? 0.7 : 2.15, 0);
          camera.updateProjectionMatrix();
        }}
      />
      <StarBurst x={W * (v ? 0.62 : 0.33)} y={H * (v ? 0.5 : 0.5)} at={ARRIVE} n={16} r={v ? 420 : 520} size={76} seed={31} />
      {[ARRIVE, 92, 150].map((at, i) => <Confetti key={at} x={W * (v ? 0.5 : 0.3)} y={H * 0.62} at={at} n={i ? 50 : 100} power={1.35} seed={40 + i} spread={1.5} />)}
      <div style={{ position: 'absolute', left: v ? 0 : 80, right: v ? 0 : undefined, top: v ? 130 : 48, textAlign: v ? 'center' : 'left' }}>
        <Kinetic text={T.cta[0]} at={10} size={v ? 104 : 98} depth={11} stagger={1.1} />
        <Kinetic text={T.cta[1]} at={24} size={v ? 190 : 150} depth={14} color={C.sun} stagger={1.6} style={{ marginTop: -8 }} />
      </div>
      {/* chaqiriq kartasi */}
      <div style={{ position: 'absolute', ...(v ? { left: 60, width: W - 120, top: 1210, height: 480 } : { left: 1080, width: 750, top: 96, height: 610 }), borderRadius: 54, background: '#fff', border: `6px solid ${C.line}`, boxShadow: `0 14px 0 ${C.line}, 0 50px 80px rgba(12,61,37,.32)`, transform: `translateY(${(1 - card) * 700}px) scale(${mix(0.7, 1, card)})`, opacity: ramp(f, 20, 28), display: 'flex', flexDirection: v ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', gap: v ? 46 : 24 }}>
        <div style={{ display: 'flex', flexDirection: v ? 'column' : 'row', alignItems: 'center', gap: v ? 18 : 28 }}>
          <Emblem size={v ? 160 : 130} />
          <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: v ? 86 : 106, lineHeight: 1, color: C.green, textShadow: extrude(C.pine, 6, 'transparent') }}>{T.brand}</div>
        </div>
        <div style={{ padding: 12, borderRadius: 26, border: `6px solid ${C.sun}` }}><QR size={q} /></div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: v ? 84 : 62, display: 'flex', justifyContent: 'center' }}>
        <div style={{ fontFamily: FONT, fontWeight: 900, fontSize: urlSize, lineHeight: 1, color: '#fff', background: C.green, borderRadius: 999, padding: v ? '32px 48px 38px' : '30px 72px 38px', border: '6px solid #fff', boxShadow: `0 12px 0 ${C.greenDark}, 0 40px 60px rgba(12,61,37,.35)`, whiteSpace: 'nowrap', transform: `translateY(${(1 - url) * 320}px)`, opacity: interpolate(f, [28, 34], [0, 1], clamp) }}>{SITE}</div>
      </div>
    </AbsoluteFill>
  );
}
