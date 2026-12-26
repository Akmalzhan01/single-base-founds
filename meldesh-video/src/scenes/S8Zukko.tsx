import { AbsoluteFill, Img, interpolate, staticFile } from 'remotion';
import { getLength, getPointAtLength } from '@remotion/paths';
import { Backdrop, Confetti, StarBurst, Tap } from '../components/Fx';
import { At, Desktop, Phone, Screen, Space, ui } from '../components/Device';
import { Kinetic } from '../components/Kinetic';
import { Camel3D } from '../three/Camel3D';
import { RECTS } from '../lib/ui';
import { clamp, hopAt, inCubic, inOut, mix, outCubic, ramp, rnd, SPR, useAnim } from '../lib/anim';
import { TEXT, type Lang } from '../i18n';
import { C, FONT } from '../theme';

// Bo'yoq yo'li: qalam zigzag yuradi, uning izidan oq-qora rasm rangga kiradi (900x1200)
const BRUSH = 'M60 40 L840 60 L60 190 L850 260 L50 380 L850 450 L50 570 L850 640 L50 760 L850 830 L50 950 L850 1020 L60 1130 L840 1170';
const LEN = getLength(BRUSH);
const PAINT: [number, number] = [26, 118];
const SEND = 122;
const WORD = 172;
const LETTER = (i: number) => 189 + i * 8;
const SOLVED = 240;
const GAL = 270;
const LIKES = [297, 315, 333];
const LANG = 376;
const SWITCH = [429, 483];

const HeartIcon = ({ size, color = C.berry }: { size: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ filter: 'drop-shadow(0 6px 8px rgba(169,42,61,.35))' }}><path d="M12 21S3 15.5 3 8.8C3 5.6 5.4 3.5 8 3.5c1.7 0 3.2.9 4 2.3.8-1.4 2.3-2.3 4-2.3 2.6 0 5 2.1 5 5.3C21 15.5 12 21 12 21z" fill={color} stroke="#fff" strokeWidth="1.4" /></svg>
);

export function S8Zukko({ lang }: { lang: Lang }) {
  const { f, t, W, H, v, sp } = useAnim();
  const T = TEXT[lang];
  const R = RECTS[lang];
  const other: Lang = lang === 'uz' ? 'ky' : 'uz';
  const pw = v ? 420 : 400;
  const ps = pw / 390;
  const px = v ? W * 0.27 : W * 0.2;
  const py = v ? H * 0.735 : H * 0.53;
  const cx = v ? W * 0.5 : W * 0.65;
  const cy = v ? H * 0.355 : H * 0.57;
  const inP = sp(0, SPR.soft);

  // telefon ekranlari ketma-ketligi
  const letters = T.word.filter((_, i) => f >= LETTER(i) + 8).length;
  const likes = LIKES.filter((x) => f >= x).length;
  const steps: [number, string][] = [[0, 'zukko'], [96, 'color-empty'], [SEND + 24, 'color-up'], [WORD - 4, `word-${f < SOLVED ? letters : 'ok'}`], [GAL - 2, `gal-${likes}`]];
  const cur = steps.filter(([at]) => f >= at).length - 1;
  const slideAt = [0, 96, -99, WORD - 4, GAL - 2][cur];
  const slide = slideAt < 0 ? 1 : ramp(f, slideAt, slideAt + 14, outCubic);
  const swaps = SWITCH.filter((x) => f >= x + 9).length;
  const now: Lang = swaps === 1 ? other : lang;
  const spin = SWITCH.reduce((a, x) => a + ramp(f, x, x + 26, inOut) * 360, 0);
  const langIn = sp(LANG, SPR.soft);

  // 1. bo'yama
  const k = ramp(f, PAINT[0], PAINT[1], (x) => x);
  const head = getPointAtLength(BRUSH, LEN * k)!;
  const fly = ramp(f, SEND, SEND + 26, inOut);
  const sh = v ? 790 : 790;
  const sw = sh * 0.75;
  const u = R.upImg[0];
  const sheetX = mix(cx, px + (u[0] + u[2] / 2 - 195) * ps, fly);
  const sheetY = mix(cy, py + (u[1] + u[3] / 2 - 422) * ps, fly);
  const sheetIn = sp(4, SPR.soft);

  const tile = v ? 172 : 184;
  const step = tile + 22;
  const cards = R.cards;
  const gs = v ? 1.26 : 1.6;
  const cam = v ? 460 : 400;
  return (
    <AbsoluteFill>
      <Backdrop from="#FFFFFF" to={['#FFE3E7', '#FFE3E7', '#FFEFC2', '#FFEFC2', '#FFDDE2'][cur]} accent={C.berry} tone={0.13} speed={1.3} />
      <div style={{ position: 'absolute', inset: 0, opacity: langIn }}><Backdrop from="#FFFFFF" to="#C4E6F8" accent={C.sky} tone={0.15} speed={1.3} /></div>
      <Space persp={1900} ry={Math.sin(t * 1.1) * 1.4}>
        <At x={px} y={py}>
          <Phone w={pw} rx={4} ry={mix(120, 15, inP) + Math.sin(t * 1.3) * 3 + spin} x={(1 - inP) * -500} scale={1 + 0.05 * hopAt(f, SEND + 22, 18, 1) + 0.04 * hopAt(f, SOLVED, 18, 1)} over={f > LANG ? undefined : <Tap x={pw * 0.72} y={(R.wordInput[0][1] + 27) * ps} at={SOLVED - 7} size={80} color={C.sun} />}>
            {f < LANG + 6 ? (
              <>
                {cur > 0 && slide < 1 && <Screen lang={lang} name={['zukko', 'zukko', 'color-up', 'color-up', 'word-ok'][cur]} w={pw} style={{ left: -pw * slide }} />}
                <Screen lang={lang} name={steps[cur][1]} w={pw} style={{ left: pw * (1 - slide) }} />
              </>
            ) : <Screen lang={now} name="home" w={pw} />}
          </Phone>
        </At>

        {f < SEND + 28 && (
          <At x={sheetX} y={sheetY} z={mix(60, 20, fly)}>
            <div style={{ position: 'absolute', left: -sw / 2, top: -sh / 2, width: sw, height: sh, transformStyle: 'preserve-3d', transform: `translateY(${(1 - sheetIn) * 900}px) rotateY(${mix(-50, -11, sheetIn) * (1 - fly) + 15 * fly}deg) rotateZ(${mix(14, 3, sheetIn) * (1 - fly)}deg) rotateX(${6 * (1 - fly)}deg) scale(${mix(1, (u[3] * ps) / sh, fly)})` }}>
              {[3, 2, 1].map((i) => <div key={i} style={{ position: 'absolute', inset: 0, borderRadius: 18, background: '#f4efe2', boxShadow: '0 0 0 2px #e2d9c4', transform: `translate3d(${i * 7}px,${i * 6}px,${-i * 6}px) rotate(${i * 0.7}deg)`, opacity: 1 - fly }} />)}
              <div style={{ position: 'absolute', inset: 0, borderRadius: 18, overflow: 'hidden', background: '#fff', boxShadow: '0 34px 60px rgba(12,61,37,.3)' }}>
                <Img src={staticFile('ui/boyama.png')} style={{ position: 'absolute', inset: 0, width: sw, height: sh }} />
                <svg viewBox="0 0 900 1200" style={{ position: 'absolute', inset: 0, width: sw, height: sh }}>
                  <defs><mask id="brush" maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="1200"><path d={BRUSH} fill="none" stroke="#fff" strokeWidth="150" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${LEN * k} ${LEN * 2}`} opacity={k > 0 ? 1 : 0} />{k >= 1 && <rect width="900" height="1200" fill="#fff" />}</mask></defs>
                  <image href={staticFile('ui/boyalgan.jpg')} width="900" height="1200" mask="url(#brush)" />
                </svg>
              </div>
              {f >= PAINT[0] - 12 && fly < 0.1 && (
                <svg width="230" height="230" viewBox="0 0 100 100" style={{ position: 'absolute', left: (head.x / 900) * sw - 8, top: (head.y / 1200) * sh - 222, transform: `translateZ(50px) rotate(${Math.sin(f * 0.5) * 6}deg)`, transformOrigin: '4% 96%', overflow: 'visible', opacity: 1 - ramp(f, PAINT[1], PAINT[1] + 6), filter: 'drop-shadow(0 16px 14px rgba(12,61,37,.35))' }}>
                  <g transform="rotate(45 4 96)"><path d="M4 96l-9-24h18z" fill="#F0CD93" /><path d="M4 96l-3.4-9h6.8z" fill={[C.berry, C.sky, C.green, C.sun][Math.floor(k * 7.99) % 4]} /><rect x="-5" y="0" width="18" height="72" fill={[C.berry, C.sky, C.green, C.sun][Math.floor(k * 7.99) % 4]} /><rect x="1" y="0" width="6" height="72" fill="rgba(255,255,255,.35)" /><rect x="-5" y="-8" width="18" height="10" rx="3" fill={C.pine} /></g>
                </svg>
              )}
            </div>
          </At>
        )}

        {/* 2. sirli so'z: harflar sochilib kelib, joyiga tushadi */}
        {f >= WORD - 6 && f < GAL + 24 && T.word.map((ch, i) => {
          const come = sp(WORD - 4 + i * 2, SPR.soft);
          const land = sp(LETTER(i), SPR.pop);
          const out = ramp(f, GAL - 8 + i * 2, GAL + 10 + i * 2, inCubic);
          const sx = cx + (rnd(i + 3) - 0.5) * (v ? 760 : 1000);
          const sy = cy + (rnd(i + 13) - 0.5) * (v ? 700 : 520) - 40;
          const tx = cx + (i - 2) * step;
          const ok = f >= SOLVED + i * 3;
          return (
            <div key={i} style={{ transformStyle: 'preserve-3d' }}>
              <div style={{ position: 'absolute', left: tx - tile / 2, top: cy - tile / 2, width: tile, height: tile, boxSizing: 'border-box', borderRadius: 40, border: `7px dashed ${C.sunDark}`, opacity: 0.45 * come * (1 - out) }} />
              <div style={{ position: 'absolute', left: mix(sx, tx, land) - tile / 2, top: mix(sy + Math.sin(t * 2 + i) * 14, cy, land) - tile / 2 - hopAt(f, SOLVED + i * 4, 24, 70), width: tile, height: tile, borderRadius: 40, display: 'grid', placeItems: 'center', background: ok ? C.green : '#fff', color: ok ? '#fff' : C.pine, fontFamily: FONT, fontWeight: 900, fontSize: tile * 0.66, lineHeight: 1, boxShadow: `0 13px 0 ${ok ? C.greenDark : C.line}, 0 34px 40px rgba(12,61,37,.25)`, transform: `translateZ(${mix(160 * rnd(i + 6), 40, land)}px) rotate(${mix((rnd(i + 23) - 0.5) * 90, 0, land)}deg) rotateY(${ramp(f, SOLVED + i * 3 - 6, SOLVED + i * 3 + 12) * 360}deg) scale(${come * (1 - out)})` }}>{ch}</div>
            </div>
          );
        })}

        {/* 3. galereya: saytdagi kartochkalar va layklar */}
        {f >= GAL && f < LANG + 26 && cards.map((c, i) => {
          const come = sp(GAL + 2 + i * 4, SPR.soft);
          const out = ramp(f, LANG - 6 + i * 2, LANG + 14 + i * 2, inCubic);
          const [lx, ly, lw, lh] = R.like[i];
          const w = c[2] * gs;
          const h = c[3] * gs;
          const cardX = v ? cx + ((i % 2) - 0.5) * (w + 40) : cx + (i - 1.5) * (w + 4);
          const cardY = v ? cy + (i < 2 ? -0.5 : 0.5) * (h + 34) : cy + Math.abs(i - 1.5) * 26 - 125;
          const liked = i < 3 && f >= LIKES[i];
          const kk = i < 3 ? f - LIKES[i] : -1;
          return (
            <div key={i} style={{ position: 'absolute', left: cardX - w / 2, top: cardY - h / 2, width: w, height: h, transformStyle: 'preserve-3d', transform: `translate3d(${(1 - come) * (px - cardX)}px,${(1 - come) * 200 - out * H * 0.9 + Math.sin(t * 1.7 + i) * 7}px,${mix(-300, i % 2 ? 40 : 90, come)}px) rotateY(${mix(80, -6, come)}deg) rotateZ(${v ? (i % 2 ? 2.5 : -2.5) : (i - 1.5) * 4.5}deg) scale(${mix(0.4, 1, come) * (1 + 0.07 * hopAt(f, LIKES[i] ?? 1e9, 16, 1))})`, filter: 'drop-shadow(0 26px 30px rgba(12,61,37,.25))' }}>
              <Img src={staticFile(`ui/${lang}/gal-c${i}.png`)} style={{ position: 'absolute', left: -14 * gs, top: -14 * gs, width: (c[2] + 28) * gs, height: (c[3] + 28) * gs }} />
              {liked && (
                <div style={{ position: 'absolute', left: (lx - c[0]) * gs, top: (ly - c[1]) * gs, width: lw * gs, height: lh * gs, borderRadius: 99, overflow: 'hidden', transform: `scale(${1 + 0.35 * hopAt(f, LIKES[i], 16, 1)})` }}>
                  <Img src={ui(lang, `gal-${i + 1}`)} style={{ position: 'absolute', width: 390 * gs, left: -lx * gs, top: -ly * gs }} />
                </div>
              )}
              {kk >= 0 && kk < 80 && Array.from({ length: 6 }, (_, j) => {
                const q = ramp(kk, j * 5, j * 5 + 48, outCubic);
                const s = (44 + rnd(i * 10 + j) * 52) * Math.min(1, q * 5);
                return q > 0 && q < 1 && <div key={j} style={{ position: 'absolute', left: (lx - c[0] + lw / 2) * gs - s / 2 + Math.sin(q * 6 + j * 2) * 46, top: (ly - c[1]) * gs - q * 430 - s / 2, opacity: 1 - q ** 3, transform: `translateZ(80px) rotate(${Math.sin(q * 5 + j) * 18}deg)` }}><HeartIcon size={s} /></div>;
              })}
            </div>
          );
        })}

        {/* 4. ikki til */}
        {f >= LANG && (
          <At x={v ? W * 0.5 : cx} y={v ? H * 0.31 : H * 0.6} z={-60}>
            <Desktop lang={now} w={v ? 860 : 900} rx={4} ry={mix(70, -10, langIn) + Math.sin(t * 1.2) * 2} x={(1 - langIn) * 1100} scale={1 + 0.03 * SWITCH.reduce((a, x) => a + hopAt(f, x + 4, 20, 1), 0)} />
          </At>
        )}
      </Space>

      {f >= LANG && (() => {
        const w = v ? 860 : 800;
        const h = v ? 160 : 146;
        const pos = SWITCH.reduce((a, x, i) => a + (i % 2 ? -1 : 1) * sp(x, SPR.snap), 0); // 0 — video tili, 1 — ikkinchi til
        const uzSide = lang === 'uz' ? 1 - pos : pos;
        const kIn = sp(LANG + 8, SPR.pop);
        return (
          <div style={{ position: 'absolute', left: (v ? W * 0.5 : cx) - w / 2, top: v ? 130 : 54, width: w, height: h, borderRadius: 999, background: '#DCEEFB', boxShadow: `inset 0 6px 0 rgba(28,108,176,.14), 0 24px 44px rgba(12,61,37,.2)`, transform: `scale(${kIn})`, fontFamily: FONT, fontWeight: 900, fontSize: h * 0.4 }}>
            <div style={{ position: 'absolute', left: 12 + uzSide * (w / 2 - 12), top: 12, width: w / 2 - 12, height: h - 30, borderRadius: 999, background: C.sky, boxShadow: `0 8px 0 ${C.skyDark}` }} />
            {T.langs.map((l, i) => <div key={l} style={{ position: 'absolute', left: (i * w) / 2, width: w / 2, top: 0, height: h - 8, display: 'grid', placeItems: 'center', color: interpolate(i ? uzSide : 1 - uzSide, [0.4, 0.6], [0, 1], clamp) > 0.5 ? '#fff' : C.skyDark }}>{l}</div>)}
            {SWITCH.map((x, i) => { const toUz = (lang === 'uz') === (i % 2 === 1); return <Tap key={x} x={w * (toUz ? 0.78 : 0.28)} y={h * 0.5} at={x} size={110} color={C.sun} />; })}
          </div>
        );
      })()}

      <StarBurst x={cx} y={cy} at={SOLVED} n={16} r={v ? 460 : 620} size={72} seed={51} />
      <Confetti x={cx} y={cy + 60} at={SOLVED + 2} n={70} power={1.1} seed={52} spread={1.6} />
      <div style={{ position: 'absolute', left: cx - W / 2, width: W, top: v ? 96 : 30, textAlign: 'center' }}>
        {([[16, 128], [WORD + 2, GAL - 14], [GAL + 6, LANG - 14]] as const).map(([at, out], i) => f > at - 2 && f < out + 24 && (
          <Kinetic key={at} text={T.zukko[i]} at={at} out={out} size={v ? 164 : 140} depth={12} color={[C.berry, C.green, C.berry][i]} edge={[C.berryDark, C.pine, C.berryDark][i]} style={{ position: 'absolute', left: 0, right: 0 }} />
        ))}
      </div>
      <Camel3D
        size={cam}
        style={{ left: v ? W * 0.57 : W - cam * 0.9, top: (v ? H * 0.765 : H - cam * 0.97) + (1 - sp(10, SPR.soft)) * 600 }}
        pose={(tt, fr) => ({
          heading: -2.4 + Math.sin(tt) * 0.08, look: [-0.08, 0.1 + Math.sin(tt * 2.4) * 0.05], tilt: Math.sin(tt * 1.9) * 0.1,
          hop: [SEND + 26, SOLVED + 4, ...LIKES, SWITCH[0] + 6, SWITCH[1] + 6].reduce((a, at) => a + hopAt(fr, at, 24, 0.55), 0), hatY: [SOLVED + 8, LIKES[2] + 4, SWITCH[1] + 10].reduce((a, at) => a + hopAt(fr, at, 26, 0.3), 0),
        })}
      />
    </AbsoluteFill>
  );
}
