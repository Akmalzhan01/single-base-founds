import { AbsoluteFill, interpolate } from 'remotion';
import { poseCamel } from '../three/builders';
import { buildWorld, Three } from '../three/World';
import { StarBurst } from '../components/Fx';
import { At, Phone, Screen, Space } from '../components/Device';
import { Kinetic } from '../components/Kinetic';
import { RECTS } from '../lib/ui';
import { clamp, hopAt, inOut, lin, mix, outCubic, ramp, SPR, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C } from '../theme';

// Bekatlar ochiladigan kadrlar (ovoz effektlari ham shu vaqtda: 19.4, 21.6, 23.75 s)
export const UNLOCK = [84, 216, 345];
const PATH: [number[], number[]] = [[0, 72, 98, 204, 230, 333, 358, 450], [0.03, 0.17, 0.182, 0.43, 0.442, 0.69, 0.702, 0.95]];

export function S4Route({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const inP = sp(34, SPR.soft);
  const w = v ? 400 : 350;
  const s = w / 390;
  const after = f >= UNLOCK[1];
  const nodes = (after ? RECTS[lang].map2 : RECTS[lang].map1).nodes;
  const scroll = interpolate(f, [60, 110, 200, 240, 330, 370], [0, 60, 90, 250, 330, 520], { ...clamp, easing: inOut });
  const swap = ramp(f, UNLOCK[1] - 2, UNLOCK[1] + 10);
  const pulse = (n: number, at: number) => {
    const k = ramp(f, at, at + 40, outCubic);
    if (f < at || k >= 1) return null;
    const [x, y, nw, nh] = nodes[n];
    return <div style={{ position: 'absolute', left: (x + nw / 2) * s - 90 * k, top: (y + nh / 2 - scroll) * s - 90 * k, width: 180 * k, height: 180 * k, boxSizing: 'border-box', borderRadius: '50%', border: `${14 * (1 - k)}px solid ${C.sun}` }} />;
  };
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#9FDBFF 0%, #DDF2FF 62%, #E9F8EE 100%)' }}>
      <Three
        width={W}
        height={H}
        setup={(st) => buildWorld(st, { long: true })}
        update={({ camera }, world, fr) => {
          const tt = fr / 60;
          world.ambient(tt);
          const u = interpolate(fr, PATH[0], PATH[1], clamp);
          const u2 = interpolate(fr + 3, PATH[0], PATH[1], clamp);
          const speed = (u2 - u) / 3;
          const p = world.place(u);
          world.setDone(u);
          UNLOCK.forEach((at, i) => world.setFlag(i, ramp(fr, at, at + 24, outCubic), tt));
          const hop = UNLOCK.reduce((n, at) => n + hopAt(fr, at + 1, 24, 0.7), 0);
          poseCamel(world.camel, {
            t: tt, walk: Math.min(1, speed * 480), phase: u * 118, heading: world.headingAt(u) - 0.18, hop,
            hatY: UNLOCK.reduce((n, at) => n + hopAt(fr, at + 6, 24, 0.24), 0), look: [Math.sin(tt * 2) * 0.12, 0.06],
          });
          // kamera tuyani ergashtiradi: boshida pastdan va yaqindan, keyin yonidan aylanib o'tadi
          const orbit = interpolate(fr, [0, 120, 260, 420], [-0.42, -0.05, 0.16, 0.42], { ...clamp, easing: lin });
          const dist = interpolate(fr, [0, 90, 300, 450], v ? [15, 20, 20, 22] : [9.5, 13.4, 13.4, 15], { ...clamp, easing: inOut });
          const cx = p.x + (v ? 0.3 : 2.1);
          camera.position.set(cx + Math.sin(orbit) * dist, interpolate(fr, [0, 100, 450], [2.0, 3.5, 4.1], clamp), p.z * 0.4 + Math.cos(orbit) * dist);
          camera.lookAt(cx, v ? 1.0 : 2.05, 0.3);
          camera.updateProjectionMatrix();
          world.sun.position.set(p.x + 7, 14, 9);
          world.sun.target.position.set(p.x, 0, 0);
        }}
      />
      {UNLOCK.map((at, i) => <StarBurst key={at} x={W * (v ? 0.64 : 0.52)} y={H * (v ? 0.4 : 0.42)} at={at + 2} n={12} r={300} size={62} seed={i + 11} />)}
      <div style={{ position: 'absolute', left: v ? 70 : 96, top: v ? 190 : 70 }}>
        <Kinetic text={T.route[0]} at={18} size={v ? 190 : 168} depth={13} />
        <Kinetic text={T.route[1]} at={34} size={v ? 190 : 168} depth={13} color={C.sun} style={{ marginTop: -14 }} />
      </div>
      <Space persp={2000}>
        <At x={v ? W * 0.72 : W * 0.845} y={v ? H * 0.77 : H * 0.55}>
          <Phone w={w} rx={5} ry={mix(-80, v ? -16 : -20, inP) + Math.sin(t * 1.3) * 4} rz={v ? 3 : 2} x={(1 - inP) * 700} y={Math.sin(t * 1.7) * 9} over={<>{pulse(0, UNLOCK[0])}{pulse(1, UNLOCK[1])}{pulse(2, UNLOCK[2])}</>}>
            <Screen lang={lang} name="map1" w={w} scroll={scroll} />
            <Screen lang={lang} name="map2" w={w} scroll={scroll} style={{ opacity: swap }} />
          </Phone>
        </At>
      </Space>
    </AbsoluteFill>
  );
}
