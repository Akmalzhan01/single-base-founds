import { AbsoluteFill, interpolate } from 'remotion';
import { Backdrop, Bubble, Tap } from '../components/Fx';
import { At, Phone, Screen, Space } from '../components/Device';
import { Camel3D } from '../three/Camel3D';
import { signupPhone } from './S2Logo';
import { clamp, hopAt, inOut, ramp, SPR, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C } from '../theme';

// Saytning o'zida harfma-harf yozib olingan 35 ta ekran: qaysi kadrda qaysi biri ko'rinadi
const TIMES = [
  0, 27, 33, 39, 45, 51, 57,                                  // ism (oxirgisi — familiya boshlanishi)
  60, 63, 67, 70, 73, 77, 80, 83, 87, 90, 94,                 // familiya
  103, 110, 118,                                              // tug'ilgan kun
  126, 132, 138,                                              // telefon
  153, 165, 171, 177, 183, 189, 195, 201, 207, 213,           // parol
  222,                                                        // tuya ko'zini yumib bo'ldi
];
const COVER = 155;

export function S3Signup({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const p = signupPhone(v, W, H);
  const open = ramp(f, 11, 28, inOut);
  let idx = 0;
  while (idx < TIMES.length - 1 && f >= TIMES[idx + 1]) idx += 1;
  const name = `reg-${String(idx).padStart(2, '0')}`;
  const scroll = interpolate(f, [0, 96, 118, 140, 156, 236, 258, 278, 298], [0, 0, 120, 190, 290, 290, 0, 0, 290], { ...clamp, easing: inOut });
  // vertikalda telefon tepaga chiqadi, pastda tuyaga joy qoladi
  const lift = v ? ramp(f, 26, 56, inOut) : 0;
  const zoom = v ? 1 - 0.06 * lift : 1 + 0.1 * ramp(f, 20, 60) + 0.12 * ramp(f, 140, 170) - 0.16 * ramp(f, 236, 268);
  const camIn = sp(16, SPR.soft);
  const size = v ? 1020 : 1060;
  const s = p.w / 390;
  return (
    <AbsoluteFill>
      <Backdrop from="#FFFFFF" to="#CBE9F8" accent={C.sky} tone={0.13} offset={420} />
      <div style={{ position: 'absolute', left: v ? W * 0.2 : W * 0.5, top: v ? H * 0.52 : -H * 0.05, width: 1180, height: 1180, borderRadius: '50%', background: `radial-gradient(circle, ${C.sun} 0%, #FFD36B 62%, rgba(255,211,107,0) 64%)`, transform: `scale(${camIn * (1 + Math.sin(t * 2) * 0.012)})` }} />
      <Camel3D
        size={size}
        view="bust"
        style={{ left: v ? W * 0.13 : W * 0.5, top: (v ? H * 0.555 : H * 0.055) + (1 - camIn) * 900 + (v ? 0 : 150) * ramp(f, 146, 172, inOut) }}
        pose={(tt, fr) => {
          const cov = Math.min(1, ramp(fr, COVER, COVER + 16) * 1.0);
          const peek = ramp(fr, 246, 258) - ramp(fr, 286, 296); // bir ko'zi bilan mo'ralaydi
          const down = ramp(fr, 338, 352);
          return {
            heading: -2.02 + Math.sin(tt * 1.3) * 0.05, look: [fr < COVER ? 0.1 : 0, fr < COVER ? -0.08 + Math.sin(tt * 5) * 0.03 : 0.02], tilt: Math.sin(tt * 1.6) * 0.05 + cov * 0.05,
            blink: cov > 0.4 && peek < 0.4 ? 1 : 0, cover: [cov * (1 - down), cov * (1 - down) * (1 - peek * 0.42)], hatY: hopAt(fr, COVER + 6, 26, 0.3) + hopAt(fr, 318, 24, 0.25), hop: 0,
          };
        }}
      />
      <Space persp={2000} ry={Math.sin(t * 1.15 + 8) * 1.2}>
        <At x={p.x} y={p.y + (H * 0.285 - p.y) * lift}>
          <Phone
            w={p.w} rx={p.rx} ry={p.ry + Math.sin(t * 1.4) * 2.5} scale={zoom}
            over={
              <>
                <Tap x={p.w * 0.24} y={p.w * 1.63} at={6} color={C.sky} size={80} />
                <Tap x={p.w * 0.55} y={(970 + 27 - 290) * s} at={312} color={C.sun} size={90} />
              </>
            }
          >
            <Screen lang={lang} name="home" w={p.w} style={{ left: -p.w * open }} />
            <Screen lang={lang} name={name} w={p.w} scroll={scroll} style={{ left: p.w * (1 - open) }} />
          </Phone>
        </At>
      </Space>
      <Bubble text={T.shy} at={166} size={v ? 62 : 62} x={v ? W * 0.1 : W * 0.5} y={v ? H * 0.872 : H * 0.05} maxW={v ? 880 : 860} tail={v ? 'right' : 'left'} />
    </AbsoluteFill>
  );
}
