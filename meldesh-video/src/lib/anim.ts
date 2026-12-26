import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
/** a..b kadr oralig'ida 0→1 */
export const ramp = (f: number, a: number, b: number, easing: (x: number) => number = Easing.inOut(Easing.cubic)) => interpolate(f, [a, b], [0, 1], { ...clamp, easing });
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const lin = (x: number) => x;
export const outCubic = Easing.out(Easing.cubic);
export const inCubic = Easing.in(Easing.cubic);
export const inOut = Easing.inOut(Easing.cubic);

export const SPR = {
  pop: { damping: 11, stiffness: 170, mass: 0.7 },     // sakrab chiqadi
  soft: { damping: 17, stiffness: 95, mass: 0.9 },     // yumshoq joylashadi
  snap: { damping: 20, stiffness: 240, mass: 0.6 },    // tez va aniq
  heavy: { damping: 14, stiffness: 80, mass: 1.3 },
};
export const useAnim = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const v = height > width;
  const sp = (at: number, config: Partial<typeof SPR.pop> = SPR.pop) => spring({ frame: frame - at, fps, config });
  return { f: frame, t: frame / fps, W: width, H: height, v, sp };
};
/** Takrorlanadigan tasodifiy son: 0..1 (seed bo'yicha har doim bir xil) */
export const rnd = (seed: number) => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** Sakrash balandligi: at kadrda boshlanadi, len kadr davom etadi */
export const hopAt = (f: number, at: number, len = 30, h = 0.9) => {
  const k = (f - at) / len;
  return k > 0 && k < 1 ? 4 * h * k * (1 - k) : 0;
};
export const squashAt = (f: number, at: number, len = 12) => {
  const k = (f - at) / len;
  return k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0;
};
