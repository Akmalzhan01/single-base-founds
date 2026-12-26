import { AbsoluteFill, interpolate } from 'remotion';
import type { Object3D } from 'three';
import { buildBalloon, P, poseCamel } from '../three/builders';
import { buildWorld, Three } from '../three/World';
import { Confetti, StarBurst } from '../components/Fx';
import { Kinetic } from '../components/Kinetic';
import { clamp, hopAt, mix, outCubic, ramp, rnd, squashAt, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C } from '../theme';

// Sharlar: [x, y, z, rang, chiqish kadri, yorilish kadri]
const BALLOONS: [number, number, number, string, number, number][] = [
  [-1.25, 3.6, 6.4, P.berry, -30, 48], [-5.6, 4.7, 1.6, P.sky, 2, 1e9], [3.2, 4.9, 0.8, P.felt, 8, 1e9], [-3.9, 3.0, 4.4, P.sun, 0, 150],
  [1.6, 3.2, 4.0, P.sky, 6, 177], [-7.6, 3.4, 0, P.felt, 14, 1e9], [5.6, 3.9, 1.6, P.berry, 12, 1e9], [-0.2, 6.4, -2, P.sun, 18, 1e9], [-3.2, 6.2, -1, P.berry, 22, 1e9],
];
const POP = 48;
const LAND = 77;

export function S1Hook({ lang }: { lang: Lang }) {
  const { f, W, H, v } = useAnim();
  const T = TEXT[lang];
  const fs = v ? 158 : 140;
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#9FDBFF 0%, #DDF2FF 62%, #E9F8EE 100%)' }}>
      <Three
        width={W}
        height={H}
        setup={(st) => {
          const w = buildWorld(st);
          const bs = BALLOONS.map(([, , , c]) => { const b = buildBalloon(st.M, c); st.scene.add(b.g); return b; });
          return { w, bs };
        }}
        update={({ camera }, { w, bs }, fr) => {
          const t = fr / 60;
          w.ambient(t);
          w.flags.forEach((_, i) => w.setFlag(i, 1, t));
          w.flags.forEach((fl) => fl.star.scale.setScalar(0.001));
          bs.forEach((b, i) => {
            const [x, y, z, , born, pop] = BALLOONS[i];
            const rise = ramp(fr, born, born + 52, outCubic);
            const float = Math.sin(t * 1.5 + i * 2.1) * 0.16;
            const near = i === 0 ? ramp(fr, 4, POP, outCubic) : 0;
            b.g.position.set(x + Math.sin(t * 0.8 + i) * 0.14, mix(y - 7, y, rise) + float, z + near * 1.6);
            b.g.rotation.z = Math.sin(t * 1.1 + i) * 0.12;
            const k = fr - pop;
            const s = k < -5 ? 1 : k < 0 ? 1 + ((k + 5) / 5) * 0.35 : 0;
            (b.g as Object3D).visible = s > 0;
            b.g.scale.setScalar(Math.max(0.001, s * (i === 0 ? 1.15 : 1)));
          });
          // tuya shardan tushadi, yerga tegib yassilanadi va quvonib sakraydi
          w.place(0.425);
          const drop = ramp(fr, POP, LAND, (x) => x * x);
          const y = fr < LAND ? mix(3.3, 0, drop) : hopAt(fr, LAND + 8, 22, 0.55) + hopAt(fr, 128, 30, 0.95) + hopAt(fr, 198, 28, 0.8) + hopAt(fr, 232, 26, 0.5);
          const born = ramp(fr, POP, POP + 9);
          poseCamel(w.camel, {
            t, hop: y, heading: -0.95 + Math.sin(t * 0.9) * 0.14, squash: squashAt(fr, LAND, 12) + squashAt(fr, 158, 10) + squashAt(fr, 226, 10),
            hatY: hopAt(fr, LAND + 2, 26, 0.34) + hopAt(fr, 140, 26, 0.3), look: [Math.sin(t * 1.4) * 0.22, 0.05], tilt: Math.sin(t * 2.1) * 0.08,
          });
          w.camel.root.visible = fr >= POP;
          w.camel.root.scale.multiplyScalar(0.25 + 0.75 * born);
          // kamera: sharga yaqin → orqaga chekinib dunyoni ochadi → tuyaga ohista yaqinlashadi
          const back = ramp(fr, POP - 2, 118);
          const push = ramp(fr, 150, 330, (x) => x);
          const cx = w.camel.root.position.x;
          const far = v ? 21.5 : 14.6;
          camera.fov = 30;
          camera.position.set(mix(-1.2, cx + 0.4 + Math.sin(t * 0.6) * 0.8, back), mix(3.6, 2.9, back) + push * 0.15, mix(v ? 17 : 14.2, far, back) - push * (v ? 1.6 : 0.8));
          camera.lookAt(mix(-1.2, cx + 0.05, back), mix(3.7, v ? 3.3 : 2.75, back), 0);
          const shake = fr >= POP && fr < POP + 16 ? (1 - (fr - POP) / 16) * 0.09 : 0;
          camera.position.x += (rnd(fr) - 0.5) * shake;
          camera.position.y += (rnd(fr + 9) - 0.5) * shake;
          camera.updateProjectionMatrix();
        }}
      />
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: interpolate(f, [POP, POP + 2, POP + 12], [0, 0.55, 0], clamp) }} />
      <StarBurst x={W * 0.5} y={H * 0.47} at={POP} n={18} r={v ? 560 : 640} size={92} />
      <Confetti x={W * 0.5} y={H * 0.5} at={POP} n={60} power={0.8} seed={2} spread={2} />
      <StarBurst x={W * (v ? 0.12 : 0.27)} y={H * 0.45} at={150} n={9} r={230} size={54} seed={4} />
      <StarBurst x={W * (v ? 0.9 : 0.72)} y={H * 0.42} at={177} n={9} r={230} size={54} seed={6} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: v ? 210 : 62, display: 'flex', flexDirection: v ? 'column' : 'row', gap: v ? 0 : 44, justifyContent: 'center', alignItems: 'center' }}>
        <Kinetic text={T.hook[0]} at={88} size={fs} depth={12} />
        <Kinetic text={T.hook[1]} at={110} size={fs} depth={12} color={C.sun} />
      </div>
    </AbsoluteFill>
  );
}
