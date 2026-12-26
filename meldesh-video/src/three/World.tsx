import { useLayoutEffect, useRef } from 'react';
import {
  CatmullRomCurve3, CircleGeometry, ConeGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  PCFShadowMap, PerspectiveCamera, Scene, SphereGeometry, Vector3, WebGLRenderer,
} from 'three';
import { useCurrentFrame } from 'remotion';
import { buildCamel, buildCloud, buildFlag, buildPrize, buildTree, buildYurt, makeMats, P, put, ribbon, type Mats } from './builders';

export type Stage = { scene: Scene; camera: PerspectiveCamera; M: Mats; aspect: number };

export function lights(scene: Scene, shadow = 13) {
  scene.add(new HemisphereLight(0xffffff, 0xcfeeda, 1.35));
  const sun = new DirectionalLight(0xfff1d0, 1.9);
  sun.position.set(7, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -shadow, right: shadow, top: 9, bottom: -9, near: 1, far: 45 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  return sun;
}

/**
 * Remotion uchun three.js oynasi: har kadrda sahna faqat kadr raqamidan hisoblanadi (requestAnimationFrame yo'q),
 * shuning uchun render qilishda ham, studiyada ham bir xil chiqadi.
 */
export function Three<S>({ width, height, setup, update, style }: {
  width: number;
  height: number;
  setup: (st: Stage) => S;
  update: (st: Stage, s: S, frame: number) => void;
  style?: React.CSSProperties;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ctx = useRef<{ r: WebGLRenderer; st: Stage; s: S } | null>(null);
  const frame = useCurrentFrame();
  useLayoutEffect(() => {
    const r = new WebGLRenderer({ canvas: canvas.current!, antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(width, height, false);
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    const st: Stage = { scene: new Scene(), camera: new PerspectiveCamera(30, width / height, 0.1, 160), M: makeMats(), aspect: width / height };
    ctx.current = { r, st, s: setup(st) };
    return () => {
      ctx.current = null;
      r.dispose();
      r.forceContextLoss();
    };
  }, [width, height]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const c = ctx.current;
    if (!c) return;
    update(c.st, c.s, frame);
    c.r.render(c.st.scene, c.st.camera);
  });
  return <canvas ref={canvas} width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, width, height, ...style }} />;
}

export const FLAG_COLORS = [P.berry, P.sky, P.felt];

/** Karvon dunyosi: yo'l bo'ylab bekatlar, oxirida kubok. len — yo'l necha marta uzaytirilgan. */
export function buildWorld({ scene, M }: Stage, { long = false } = {}) {
  scene.fog = new Fog('#E3F3FF', long ? 24 : 26, long ? 58 : 62);
  const sun = lights(scene, long ? 16 : 13);
  const ground = put(scene, new CircleGeometry(90, 64), M(P.grass), long ? 10 : 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  const shifts = long ? [-46, 0, 46] : [0];
  for (const dx of shifts) {
    for (const [x, z, sx, sy, sz, c] of [
      [-13, -9, 9, 2.4, 4, P.hillA], [-2, -11, 10, 3, 4.5, P.hillB], [11, -9.5, 9, 2.6, 4, P.hillA], [22, -12, 9, 3.2, 4, P.hillB], [-24, -12, 9, 3, 4, P.hillB],
    ] as [number, number, number, number, number, string][]) {
      const h = put(scene, new SphereGeometry(1, 40, 24), M(c), x + dx, -0.3, z);
      h.scale.set(sx, sy, sz);
      h.castShadow = false;
    }
    for (const [x, z, r, hgt, c] of [
      [-22, -24, 7, 10, P.rockB], [-12, -22, 6.5, 12, P.rock], [-1, -26, 8, 14, P.rockB], [9, -22, 6, 11, P.rock], [19, -25, 7.5, 13, P.rockB],
      ...(long ? [] : [[30, -23, 7, 10, P.rock], [-32, -22, 6, 9, P.rock]]),
    ] as [number, number, number, number, string][]) {
      put(scene, new ConeGeometry(r, hgt, 7), M(c), x + dx, hgt / 2 - 0.5, z, false);
      put(scene, new ConeGeometry(r * 0.306, hgt * 0.3, 7), M('#FFFFFF'), x + dx, hgt - 0.5 - (hgt * 0.3) / 2 + 0.02, z, false);
    }
  }
  const disc = new Mesh(new CircleGeometry(2.2, 48), new MeshBasicMaterial({ color: P.sun, fog: false }));
  disc.position.set(16, 13, -30);
  scene.add(disc);
  const clouds: { g: Group; x: number }[] = [];
  for (const dx of shifts) {
    for (const [x, y, z, s] of [[-10, 8.4, -14, 1.1], [4, 9.6, -18, 1.4], [15, 7.6, -12, 0.9], [-20, 10, -20, 1.3]]) {
      const g = buildCloud(M);
      g.position.set(x + dx, y, z);
      g.scale.multiplyScalar(s);
      scene.add(g);
      clouds.push({ g, x: x + dx });
    }
  }

  const pts = long
    ? [[-9, 2.4], [-5.5, 3.3], [-2, 1.8], [2, 3.0], [6, 1.6], [10, 3.0], [14, 1.7], [18, 2.9], [22, 1.7], [25.5, 1.4]]
    : [[-7.6, 2.6], [-5.2, 3.3], [-2.6, 2.0], [0.2, 2.9], [2.8, 1.6], [5.0, 1.9], [7.0, 0.9]];
  const curve = new CatmullRomCurve3(pts.map(([x, z]) => new Vector3(x, 0, z)));
  const segs = long ? 320 : 160;
  put(scene, ribbon(curve, 1.75, segs, 0.015), M.side(P.roadEdge), 0, 0, 0, false).receiveShadow = true;
  put(scene, ribbon(curve, 1.4, segs, 0.03), M.side(P.road), 0, 0, 0, false).receiveShadow = true;
  // bosib o'tilgan yo'l — saytdagi xaritadagidek yashil iz
  const done = put(scene, ribbon(curve, 0.42, segs, 0.045), M.side(P.felt), 0, 0, 0, false);
  done.receiveShadow = true;
  const setDone = (u: number) => done.geometry.setDrawRange(0, Math.max(0, Math.floor(u * segs)) * 6);
  setDone(0);

  const yurt = buildYurt(M);
  yurt.position.set(long ? -9.4 : -7.4, 0, long ? -1.4 : -0.9);
  yurt.rotation.y = 0.35;
  scene.add(yurt);
  const trees: [number, number, 'poplar' | 'round'][] = long
    ? [[-12.4, -1.6, 'poplar'], [-6, -2.9, 'round'], [-3.6, -3.8, 'poplar'], [-2.8, -3.4, 'poplar'], [1.4, -3.2, 'round'], [4.2, -4, 'poplar'], [8.4, -3.2, 'round'], [9.4, -4, 'poplar'], [12.4, -3.4, 'poplar'], [16.2, -3, 'round'], [20, -3.8, 'poplar'], [20.9, -3.4, 'poplar'], [23.6, -3.4, 'round'], [30, -2, 'poplar'], [31, -3, 'round'], [-15, -3, 'round']]
    : [[-10.2, -1.6, 'poplar'], [-4.4, -2.8, 'round'], [-1.4, -3.6, 'poplar'], [-0.6, -3.2, 'poplar'], [3.6, -3.4, 'round'], [9.6, -1.8, 'poplar'], [10.4, -2.6, 'poplar'], [-12.6, -3, 'round'], [13, -3.5, 'round']];
  for (const [x, z, k] of trees) {
    const t = buildTree(M, k);
    t.position.set(x, 0, z);
    scene.add(t);
  }
  const stops = long ? [0.24, 0.5, 0.76] : [0.27, 0.52, 0.76];
  const flags = stops.map((u, i) => {
    const f = buildFlag(M, FLAG_COLORS[i], i + 1);
    const p = curve.getPointAt(u);
    f.g.position.set(p.x, 0, p.z - 1.25);
    scene.add(f.g);
    return f;
  });
  const prize = buildPrize(M);
  const end = curve.getPointAt(1);
  prize.g.position.set(end.x + 1.5, 0, end.z - (long ? 0.6 : 1.2));
  scene.add(prize.g);
  const camel = buildCamel(M);
  scene.add(camel.root);

  /** Bekat ochilishi: k 0→1 */
  const setFlag = (i: number, k: number, t: number) => {
    const f = flags[i];
    f.lock.visible = k < 0.5;
    f.open.visible = k >= 0.5;
    const spin = Math.min(1, Math.max(0, k));
    f.cloth.rotation.y = Math.sin(t * 2.2 + i * 1.3) * 0.22 + spin * Math.PI * 2;
    const b = Math.sin(spin * Math.PI);
    f.g.scale.set(1 + b * 0.12, 1 + b * 0.22, 1 + b * 0.12);
    f.star.scale.setScalar(Math.max(0.001, 0.55 * k));
    f.star.rotation.y = t * 2;
  };
  const place = (u: number) => {
    const p = curve.getPointAt(Math.min(1, Math.max(0, u)));
    camel.root.position.x = p.x;
    camel.root.position.z = p.z;
    return p;
  };
  const headingAt = (u: number) => {
    const tg = curve.getTangentAt(Math.min(0.999, Math.max(0, u)));
    return Math.atan2(-tg.z, tg.x);
  };
  const ambient = (t: number) => {
    for (const c of clouds) c.g.position.x = c.x + t * 0.35;
    prize.cup.rotation.y = t * 0.8;
    prize.halo.material.opacity = 0.75 + Math.sin(t * 2.4) * 0.2;
  };
  return { curve, flags, prize, camel, sun, stops, setFlag, setDone, place, headingAt, ambient };
}
export type World = ReturnType<typeof buildWorld>;
