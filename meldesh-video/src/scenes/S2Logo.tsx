import { AbsoluteFill } from 'remotion';
import { Backdrop, Rays, StarBurst } from '../components/Fx';
import { At, Desktop, Phone, Screen, Space } from '../components/Device';
import { Emblem } from '../components/Logo';
import { extrude, Kinetic } from '../components/Kinetic';
import { Camel3D } from '../three/Camel3D';
import { hopAt, mix, outCubic, ramp, SPR, squashAt, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C, FONT } from '../theme';

export const signupPhone = (v: boolean, W: number, H: number) => (v ? { x: W * 0.36, y: H * 0.415, w: 500, ry: 12, rx: 3 } : { x: W * 0.31, y: H * 0.53, w: 400, ry: 14, rx: 4 });

export function S2Logo({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const intro = sp(2, SPR.pop);
  const go = ramp(f, 92, 128);                 // logotip chetga suriladi, qurilmalar kiradi
  const leave = ramp(f, 384, 420);             // telefon keyingi sahnadagi joyiga boradi
  const big = v ? 190 : 230;
  const x0 = W / 2;
  const x1 = v ? W / 2 : W * 0.232;
  const y0 = H * (v ? 0.4 : 0.46);
  const y1 = v ? H * 0.135 : H * 0.3;
  const k = mix(1, v ? 0.8 : 0.58, go);
  const inP = sp(100, SPR.soft);
  const inD = sp(112, SPR.soft);
  const sway = Math.sin(t * 1.15);
  const target = signupPhone(v, W, H);
  const pw = v ? 400 : 320;
  const p0 = v ? { x: W * 0.73, y: H * 0.61 } : { x: W * 0.845, y: H * 0.56 };
  const walk = ramp(f, 235, 318, (x) => x);
  const cs = v ? 560 : 470;
  return (
    <AbsoluteFill>
      <Backdrop from="#FFFFFF" to="#CBE9F8" accent={C.sky} tone={0.13} />
      <Rays x={mix(x0, x1, go)} y={mix(y0, y1, go)} color="#F6B92B" opacity={0.3 * intro * (1 - 0.75 * go)} />
      <StarBurst x={x0} y={y0 - 80} at={8} n={16} r={v ? 520 : 700} size={80} seed={3} />
      <Space persp={2000} ry={sway * 1.2} rx={Math.cos(t) * 0.8}>
        <At x={v ? W * 0.44 : W * 0.655} y={v ? H * 0.47 : H * 0.42} z={-120}>
          <Desktop lang={lang} w={v ? 860 : 850} ry={mix(78, v ? 10 : -15, inD) + sway * 3} rx={4} x={(1 - inD) * 900 + leave * 1500} y={sway * 8 + leave * -200} scale={mix(0.6, 1, inD)} />
        </At>
        <At x={mix(p0.x, target.x, leave)} y={mix(p0.y, target.y, leave)} z={mix(180, 0, leave)}>
          <Phone w={mix(pw, target.w, leave)} ry={mix(mix(-150, -24, inP) - sway * 5, target.ry, leave)} rx={mix(6, target.rx, leave)} rz={mix(3, 0, leave)} x={(1 - inP) * 700} y={(1 - inP) * 300 + Math.cos(t * 1.3) * 12 * (1 - leave)} scale={mix(0.5, 1, inP)}>
            <Screen lang={lang} name="home" w={mix(pw, target.w, leave)} />
          </Phone>
        </At>
      </Space>
      <div style={{ position: 'absolute', left: mix(x0, x1, go) - W / 2, top: mix(y0, y1, go) - 400, width: W, height: 800, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: `translateX(${-leave * W * 0.7}px) scale(${k})`, opacity: 1 - leave }}>
        <Emblem size={big} spin={(1 - ramp(f, 2, 50, outCubic)) * 720} scale={intro} />
        <Kinetic text={T.brand} at={14} size={v ? 212 : 246} depth={16} color={C.green} edge={C.pine} stagger={3} style={{ marginTop: 14 }} />
        <div style={{ marginTop: 30, fontFamily: FONT, fontWeight: 900, fontSize: v ? 62 : 74, color: C.pine, background: C.sun, padding: '10px 44px 14px', borderRadius: 999, boxShadow: `0 8px 0 ${C.sunDark}, 0 26px 40px rgba(12,61,37,.2)`, whiteSpace: 'nowrap', transform: `scale(${sp(46, SPR.pop)}) rotate(${(1 - sp(46)) * -10}deg)`, textShadow: extrude('rgba(255,255,255,.35)', 2, 'transparent') }}>{T.tagline}</div>
      </div>
      <Camel3D
        size={cs}
        style={{ left: mix(-cs, v ? W * 0.02 : W * 0.115, walk) - leave * 900, top: v ? H * 0.69 : H - cs - 6 }}
        pose={(tt, fr) => {
          const w = fr > 235 && fr < 318 ? 1 : 0;
          return { walk: w, phase: fr * 0.2, heading: mix(-0.15, -0.62, ramp(fr, 312, 335)), hop: hopAt(fr, 336, 28, 0.7), squash: squashAt(fr, 364, 10), hatY: hopAt(fr, 340, 30, 0.25), look: [Math.sin(tt) * 0.1, 0.12] };
        }}
      />
    </AbsoluteFill>
  );
}
