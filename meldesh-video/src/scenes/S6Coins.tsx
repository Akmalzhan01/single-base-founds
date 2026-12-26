import { AbsoluteFill, interpolate } from 'remotion';
import type { Group } from 'three';
import { buildCoin } from '../three/builders';
import { lights, Three } from '../three/World';
import { Backdrop, Coin2D, Confetti, Rays, StarBurst } from '../components/Fx';
import { At, Phone, Screen, Space } from '../components/Device';
import { extrude } from '../components/Kinetic';
import { Camel3D } from '../three/Camel3D';
import { clamp, hopAt, mix, outCubic, ramp, rnd, SPR, squashAt, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C, FONT } from '../theme';

const N = 64;
const COUNT: [number, number] = [44, 162]; // hisoblagich 0 → 70

export function S6Coins({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const inP = sp(0, SPR.soft);
  const w = v ? 440 : 410;
  const px = v ? W * 0.5 : W * 0.25;
  const py = v ? H * 0.38 : H * 0.53;
  const n = Math.round(70 * ramp(f, COUNT[0], COUNT[1], outCubic));
  const done = f >= COUNT[1];
  const tick = f > COUNT[0] && !done ? 1 + 0.035 * Math.abs(Math.sin(f * 0.55)) : 1;
  const land = 1 + interpolate(f, [COUNT[1], COUNT[1] + 6, COUNT[1] + 20], [0, 0.2, 0], clamp);
  const show = sp(22, SPR.pop);
  const nx = v ? W * 0.5 : W * 0.66;
  const ny = v ? H * 0.765 : H * 0.33;
  const cs = v ? 480 : 440;
  const size = v ? 250 : 330;
  return (
    <AbsoluteFill>
      <Backdrop from="#FFF0B8" to="#F6B92B" accent="#fff" tone={0.3} speed={1.2} />
      <Rays x={px} y={py - 60} color="#fff" opacity={0.5} speed={0.25} />
      <Space persp={1900} ry={Math.sin(t * 1.1) * 1.4}>
        <At x={px} y={py}>
          <Phone w={w} rx={mix(30, 5, inP)} ry={mix(200, v ? -8 : 13, inP) + Math.sin(t * 1.4) * 4} rz={mix(-20, -2, inP)} scale={mix(0.5, 1, inP) * (1 + 0.02 * Math.sin(f * 0.6) * (f > 36 && f < 150 ? 1 : 0))}>
            <Screen lang={lang} name="result" w={w} />
          </Phone>
        </At>
      </Space>
      <Three
        width={W}
        height={H}
        setup={({ scene, camera, M }) => {
          lights(scene, 6);
          camera.fov = 40;
          camera.position.set(0, 0, 14);
          camera.updateProjectionMatrix();
          return Array.from({ length: N }, () => { const c = buildCoin(M); scene.add(c); return c; });
        }}
        update={({ camera }, coins: Group[], fr) => {
          // tangalar telefondan favvora bo'lib otiladi: boshlang'ich tezlik + tortishish kuchi
          const hh = Math.tan((camera.fov * Math.PI) / 360) * 14;
          const hw = hh * camera.aspect;
          const ox = (px / W) * 2 * hw - hw;
          const oy = hh - ((py - w * 0.5) / H) * 2 * hh;
          coins.forEach((c, i) => {
            const born = 34 + i * 2.3 + rnd(i) * 4;
            const s = (fr - born) / 60;
            c.visible = s > 0 && s < 2.4;
            if (!c.visible) return;
            const a = (rnd(i + 5) - 0.5) * 1.5 + (v ? 0 : 0.32);
            const sp0 = 7 + rnd(i + 9) * 5;
            const x = ox + Math.sin(a) * sp0 * s * 1.05;
            const y = oy + Math.cos(a) * sp0 * s - 7.6 * s * s;
            const z = (rnd(i + 21) * 7 - 1) * Math.min(1, s * 1.4);
            c.position.set(x, y, z);
            c.rotation.set(s * (3 + rnd(i) * 5), s * (4 + rnd(i + 2) * 6), i);
            c.scale.setScalar(Math.min(1, s * 6) * (0.75 + rnd(i + 30) * 0.5));
          });
        }}
      />
      <div style={{ position: 'absolute', left: nx - W / 2, top: ny - 260, width: W, height: 520, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 34, transform: `scale(${show * tick * land})`, fontFamily: FONT, fontWeight: 900 }}>
        <div style={{ perspective: 900 }}><Coin2D size={size * 0.86} spin={f * 6 * (1 - ramp(f, COUNT[1] - 20, COUNT[1] + 20)) } /></div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ fontSize: size, lineHeight: 0.95, color: C.green, textShadow: extrude(C.pine, 14), fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>+{n}</div>
          <div style={{ fontSize: size * 0.36, lineHeight: 1, color: '#fff', textShadow: extrude(C.sunDark, 7), marginTop: 20, transform: `scale(${sp(66, SPR.pop)})` }}>{T.coins}</div>
        </div>
      </div>
      <Camel3D
        size={cs}
        style={{ left: v ? W * 0.55 : W * 0.765, top: (v ? H * 0.02 : H - cs + 4) + (1 - sp(14, SPR.soft)) * (v ? -700 : 600) }}
        pose={(tt, fr) => ({
          heading: v ? -2.5 : -2.5 + Math.sin(tt) * 0.1, look: [0, 0.1 + Math.sin(tt * 3) * 0.05], tilt: Math.sin(tt * 3) * 0.08,
          hop: [40, 74, 108, 142, 176, 214, 250].reduce((a, at, i) => a + hopAt(fr, at, 28, i > 3 ? 0.95 : 0.6), 0), squash: [68, 102, 136, 170, 204, 242].reduce((a, at) => a + squashAt(fr, at, 8), 0) * 0.7,
          hatY: [46, 80, 114, 148, 182, 220].reduce((a, at) => a + hopAt(fr, at, 26, 0.24), 0),
        })}
      />
      <Confetti x={W * 0.12} y={H * 0.95} at={COUNT[1]} n={60} power={1.35} seed={5} />
      <Confetti x={W * 0.88} y={H * 0.95} at={COUNT[1] + 4} n={60} power={1.35} seed={6} />
      <StarBurst x={nx} y={ny} at={COUNT[1]} n={16} r={v ? 460 : 560} size={76} seed={8} />
    </AbsoluteFill>
  );
}
