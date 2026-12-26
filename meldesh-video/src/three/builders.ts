// Saytning bosh sahifasidagi 3D dunyo (meldesh/src/components/Hero3D.jsx) modellari.
// Shakllar, ranglar va o'lchamlar o'sha yerdan aynan olingan: tuya, bekat bayroqlari, shar, kubok, o'tov.
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DataTexture,
  DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry, Material, Mesh, MeshBasicMaterial,
  MeshToonMaterial, NearestFilter, Object3D, RedFormat, Shape, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace,
  TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';

export const P = {
  fur: '#E2B26E', furDark: '#C48F4C', furLight: '#F3D6A2', hoof: '#7A4A1E', ink: '#173326',
  felt: '#009746', berry: '#E2465A', sky: '#2F8FD8', sun: '#F6B92B', gold: '#FFC83D', wool: '#FFFDF5', wood: '#9C6B33',
  grass: '#74CF8C', hillA: '#52BC76', hillB: '#93DBA3', rock: '#8FB7D4', rockB: '#AFCDE4', leaf: '#2E9E5B', leafB: '#45B36A',
  road: '#F4E2B8', roadEdge: '#DCC08A', door: '#B5462F',
};

export type Mats = ((c: string) => MeshToonMaterial) & { ramp: DataTexture; side: (c: string) => MeshToonMaterial };

export function makeMats(): Mats {
  const ramp = new DataTexture(new Uint8Array([110, 190, 255]), 3, 1, RedFormat);
  ramp.minFilter = NearestFilter;
  ramp.magFilter = NearestFilter;
  ramp.needsUpdate = true;
  const cache = new Map<string, MeshToonMaterial>();
  const get = (c: string, side: boolean) => {
    const k = `${side}${c}`;
    let m = cache.get(k);
    if (!m) {
      m = new MeshToonMaterial({ color: new Color(c), gradientMap: ramp, ...(side ? { side: DoubleSide } : {}) });
      cache.set(k, m);
    }
    return m;
  };
  return Object.assign((c: string) => get(c, false), { ramp, side: (c: string) => get(c, true) });
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

export function put(parent: Object3D, geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  parent.add(m);
  return m;
}

export function starGeo(outer = 0.62, inner = 0.28, depth = 0.2) {
  const s = new Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 2 });
  g.center();
  return g;
}

export type Camel = { root: Group; body: Group; head: Group; hat: Group; legs: Group[]; eyes: Group[]; tail: Group; arms: { g: Group; side: number }[] };

/** Qalpoqli tuya. +x tomonga qarab turadi. arms — parol yozilganda ko'zini yopadigan oyoqchalar. */
export function buildCamel(M: Mats): Camel {
  const root = new Group();
  const body = new Group();
  root.add(body);
  put(body, new SphereGeometry(1, 40, 28), M(P.fur), 0, 1.75, 0).scale.set(1.25, 0.7, 0.66);
  put(body, new SphereGeometry(0.6, 32, 22), M(P.fur), -0.12, 2.32, 0).scale.set(1.15, 0.95, 0.85);

  const rugTex = canvasTex(512, 256, (g) => {
    g.scale(2, 2);
    const w = 256;
    const h = 128;
    g.fillStyle = P.berry; g.fillRect(0, 0, w, h);
    g.fillStyle = P.sun;
    g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12); g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
    g.strokeStyle = P.wool; g.lineWidth = 8; g.lineCap = 'round';
    for (const cx of [70, 186]) {
      g.beginPath();
      g.moveTo(cx, 100); g.lineTo(cx, 66);
      g.bezierCurveTo(cx, 34, cx - 32, 30, cx - 32, 52); g.bezierCurveTo(cx - 32, 66, cx - 14, 66, cx - 14, 54);
      g.moveTo(cx, 66); g.bezierCurveTo(cx, 34, cx + 32, 30, cx + 32, 52); g.bezierCurveTo(cx + 32, 66, cx + 14, 66, cx + 14, 54);
      g.stroke();
    }
  });
  const rug = put(body, new CylinderGeometry(0.75, 0.75, 1.1, 48, 1, true, -0.4, 3.94), new MeshToonMaterial({ map: rugTex, gradientMap: M.ramp, side: DoubleSide }), -0.1, 1.8, 0);
  rug.rotation.z = Math.PI / 2;

  const neck = new CatmullRomCurve3([new Vector3(0.85, 1.9, 0), new Vector3(1.3, 2.35, 0), new Vector3(1.55, 2.95, 0)]);
  put(body, new TubeGeometry(neck, 20, 0.25, 20), M(P.fur));
  const scarf = put(body, new TorusGeometry(0.28, 0.11, 16, 36), M(P.felt), 1.24, 2.27, 0);
  scarf.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(0.62, 0.78, 0).normalize());
  put(body, new BoxGeometry(0.14, 0.42, 0.08), M(P.felt), 1.36, 2.02, 0.26).rotation.set(0.25, 0, -0.3);

  const head = new Group();
  head.position.set(1.66, 3.08, 0);
  body.add(head);
  put(head, new SphereGeometry(0.44, 36, 26), M(P.fur)).scale.set(1.05, 0.92, 0.92);
  put(head, new SphereGeometry(0.32, 32, 22), M(P.furLight), 0.4, -0.12, 0).scale.set(1.15, 0.85, 0.95);
  for (const s of [-1, 1]) put(head, new SphereGeometry(0.045, 12, 10), M(P.ink), 0.73, -0.06, s * 0.11, false);
  const smile = new Group();
  smile.position.set(0.66, -0.25, 0);
  smile.rotation.y = Math.PI / 2;
  head.add(smile);
  put(smile, new TorusGeometry(0.11, 0.024, 8, 20, Math.PI), M(P.ink), 0, 0, 0, false).rotation.z = Math.PI;
  for (const s of [-1, 1]) put(head, new SphereGeometry(0.08, 14, 10), M('#F59AA5'), 0.38, -0.08, s * 0.3, false).scale.set(1, 0.6, 0.4);

  const eyes: Group[] = [];
  for (const s of [-1, 1]) {
    const eye = new Group();
    eye.position.set(0.16, 0.12, s * 0.3);
    head.add(eye);
    put(eye, new SphereGeometry(0.12, 22, 16), M(P.wool), 0, 0, 0, false);
    put(eye, new SphereGeometry(0.075, 18, 14), M(P.ink), 0.05, 0, s * 0.07, false);
    put(eye, new SphereGeometry(0.026, 10, 8), new MeshBasicMaterial({ color: '#ffffff' }), 0.08, 0.035, s * 0.135, false);
    eyes.push(eye);
  }
  for (const s of [-1, 1]) {
    const ear = put(head, new SphereGeometry(0.11, 16, 12), M(P.furDark), -0.22, 0.22, s * 0.36);
    ear.scale.set(0.7, 1.5, 0.6);
    ear.rotation.x = s * 0.7;
  }

  const hat = new Group();
  hat.position.set(-0.06, 0.3, 0);
  hat.rotation.z = 0.2;
  head.add(hat);
  const prof = [[0.36, 0], [0.35, 0.1], [0.3, 0.3], [0.21, 0.48], [0.11, 0.6], [0, 0.63]].map(([r, y]) => new Vector2(r, y));
  put(hat, new LatheGeometry(prof, 36), M(P.wool));
  put(hat, new CylinderGeometry(0.4, 0.37, 0.13, 36, 1, true), M.side(P.ink), 0, 0.04, 0);
  put(hat, new SphereGeometry(0.055, 14, 10), M(P.ink), 0, 0.64, 0);

  const legs: Group[] = [];
  for (const [x, z, ph] of [[0.72, 0.3, 0], [0.72, -0.3, Math.PI], [-0.72, 0.3, Math.PI], [-0.72, -0.3, 0]]) {
    const leg = new Group();
    leg.position.set(x, 1.45, z);
    leg.userData.ph = ph;
    body.add(leg);
    put(leg, new CylinderGeometry(0.14, 0.11, 1.4, 18), M(z > 0 ? P.fur : P.furDark), 0, -0.68, 0);
    put(leg, new CylinderGeometry(0.15, 0.16, 0.14, 18), M(P.hoof), 0, -1.38, 0);
    legs.push(leg);
  }
  const tail = new Group();
  tail.position.set(-1.2, 1.95, 0);
  body.add(tail);
  put(tail, new CylinderGeometry(0.05, 0.04, 0.6, 10), M(P.furDark), 0, -0.3, 0, false);
  put(tail, new SphereGeometry(0.1, 14, 10), M(P.hoof), 0, -0.62, 0, false);
  tail.rotation.z = -0.35;

  const arms = [-1, 1].map((side) => {
    const g = new Group();
    put(g, new CylinderGeometry(0.13, 0.15, 1.6, 20), M(P.fur), 0, -0.86, 0, false);
    put(g, new SphereGeometry(0.175, 24, 18), M(P.hoof), 0, 0, 0, false).scale.set(0.9, 1, 0.95);
    g.visible = false;
    head.add(g);
    return { g, side };
  });

  root.scale.setScalar(0.8);
  return { root, body, head, hat, legs, eyes, tail, arms };
}

export type CamelPose = {
  t: number;            // soniya (nafas olish, dum)
  walk?: number;        // 0..1 — qadam kuchi
  phase?: number;       // qadam fazasi
  heading?: number;     // y o'qi atrofida burilish
  hop?: number;         // balandlik
  squash?: number;      // 0..1 — yerga tushganda yassilanish
  blink?: number;       // 0 ochiq, 1 yumuq
  look?: [number, number]; // boshni burish: [chap-o'ng, tepa-past]
  tilt?: number;
  cover?: [number, number]; // 0..1 — har bir ko'zini oyog'i bilan yopadi
  hatY?: number;        // qalpoq sakrashi
};

const up = new Vector3(0, 1, 0);
export function poseCamel(c: Camel, p: CamelPose) {
  const walk = p.walk ?? 0;
  const ph = p.phase ?? 0;
  c.root.rotation.y = p.heading ?? 0;
  c.root.position.y = p.hop ?? 0;
  const sq = p.squash ?? 0;
  c.root.scale.set(0.8 * (1 + sq * 0.12), 0.8 * (1 - sq * 0.18), 0.8 * (1 + sq * 0.12));
  for (const l of c.legs) l.rotation.z = Math.sin(ph + l.userData.ph) * 0.5 * walk;
  const air = Math.min(1, (p.hop ?? 0) / 0.6);
  c.legs.forEach((l, i) => { l.rotation.z += (i < 2 ? 0.55 : -0.55) * air; });
  c.body.position.y = Math.abs(Math.sin(ph)) * 0.08 * walk + Math.sin(p.t * 2.2) * 0.025 * (1 - walk);
  const [yaw, pitch] = p.look ?? [0, 0];
  c.head.rotation.set(0, yaw, pitch + Math.sin(ph * 2) * 0.05 * walk + Math.sin(p.t * 1.5) * 0.04 * (1 - walk), 'YXZ');
  c.head.rotation.x = p.tilt ?? 0;
  c.tail.rotation.x = Math.sin(p.t * 3) * 0.25;
  // tabiiy ko'z yumib-ochish (deterministik)
  const b = (p.t + 0.9) % 2.7;
  const auto = b < 0.14 ? Math.sin((b / 0.14) * Math.PI) : 0;
  const shut = Math.max(p.blink ?? 0, auto);
  for (const e of c.eyes) e.scale.y = 1 - 0.92 * shut;
  c.hat.position.y = 0.3 + (p.hatY ?? 0);
  c.hat.rotation.z = 0.2 + (p.hatY ?? 0) * 0.6;
  for (const { g, side } of c.arms) {
    const k = p.cover?.[side < 0 ? 0 : 1] ?? 0;
    g.visible = k > 0.01;
    const from = new Vector3(0.75, -1.9, side * 0.62);
    const to = new Vector3(0.36, 0.11, side * 0.36);
    g.position.lerpVectors(from, to, k);
    const shoulder = new Vector3(0.62, -2.4, side * 0.85);
    g.quaternion.setFromUnitVectors(up, g.position.clone().sub(shoulder).normalize());
  }
}

export function buildYurt(M: Mats) {
  const g = new Group();
  put(g, new CylinderGeometry(1.3, 1.3, 1.0, 40), M(P.wool), 0, 0.5, 0);
  put(g, new CylinderGeometry(1.325, 1.325, 0.16, 40, 1, true), M.side(P.berry), 0, 0.84, 0, false);
  put(g, new CylinderGeometry(1.318, 1.318, 0.07, 40, 1, true), M.side(P.sun), 0, 0.68, 0, false);
  put(g, new SphereGeometry(1.36, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), M(P.wool), 0, 0.98, 0).scale.y = 0.6;
  put(g, new CylinderGeometry(0.3, 0.34, 0.14, 24), M(P.wood), 0, 1.8, 0);
  put(g, new BoxGeometry(0.56, 0.78, 0.08), M(P.door), 0, 0.39, 1.29);
  put(g, new BoxGeometry(0.72, 0.09, 0.1), M(P.sun), 0, 0.82, 1.31, false);
  return g;
}

export function buildTree(M: Mats, kind: 'poplar' | 'round') {
  const g = new Group();
  put(g, new CylinderGeometry(0.09, 0.13, 0.9, 10), M(P.wood), 0, 0.45, 0);
  if (kind === 'poplar') put(g, new SphereGeometry(0.5, 22, 18), M(P.leaf), 0, 1.75, 0).scale.set(0.85, 2.3, 0.85);
  else {
    put(g, new SphereGeometry(0.72, 22, 18), M(P.leafB), 0, 1.35, 0);
    put(g, new SphereGeometry(0.5, 20, 16), M(P.leafB), 0.45, 1.05, 0.15);
  }
  return g;
}

export function buildCloud(M: Mats) {
  const g = new Group();
  for (const [x, y, r] of [[0, 0, 0.9], [0.9, 0.25, 1.1], [1.9, 0, 0.85], [0.9, -0.3, 0.9], [-0.75, -0.2, 0.6]]) {
    put(g, new SphereGeometry(r, 22, 16), M('#FFFFFF'), x, y, 0, false);
  }
  g.scale.set(1, 0.72, 0.6);
  return g;
}

export type Flag = { g: Group; cloth: Group; lock: Mesh; open: Mesh; star: Mesh };
/** Bekat bayrog'i. Avval kulrang va qulflangan, setFlag(…, 1) da rangga kiradi. */
export function buildFlag(M: Mats, color: string, n: number): Flag {
  const g = new Group();
  put(g, new CylinderGeometry(0.05, 0.06, 2.4, 12), M(P.wood), 0, 1.2, 0);
  put(g, new SphereGeometry(0.09, 14, 10), M(P.sun), 0, 2.44, 0);
  const cloth = new Group();
  cloth.position.set(0.05, 2.02, 0);
  g.add(cloth);
  const face = (bg: string, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) => new MeshToonMaterial({
    gradientMap: M.ramp,
    map: canvasTex(256, 192, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.strokeStyle = '#fff'; draw(c, w, h); }),
  });
  const open = put(cloth, new BoxGeometry(0.95, 0.68, 0.04), face(color, (c, w, h) => {
    c.font = '900 144px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), w / 2, h / 2 + 10);
  }), 0.48, 0, 0);
  const lock = put(cloth, new BoxGeometry(0.95, 0.68, 0.04), face('#9DB0BC', (c, w, h) => {
    c.lineWidth = 15; c.beginPath(); c.arc(w / 2, h / 2 - 12, 27, Math.PI, 0); c.lineTo(w / 2 + 27, h / 2 + 8); c.moveTo(w / 2 - 27, h / 2 - 12); c.lineTo(w / 2 - 27, h / 2 + 8); c.stroke();
    c.beginPath(); c.roundRect(w / 2 - 44, h / 2 - 2, 88, 64, 14); c.fill();
  }), 0.48, 0, 0);
  const star = put(g, starGeo(), goldMat(M), 0, 2.95, 0);
  star.scale.setScalar(0.001);
  return { g, cloth, lock, open, star };
}

export const goldMat = (M: Mats) => new MeshToonMaterial({ color: new Color(P.gold), gradientMap: M.ramp, side: DoubleSide, emissive: new Color('#7a4f00'), emissiveIntensity: 0.28 });

export function buildPrize(M: Mats) {
  const g = new Group();
  put(g, new CylinderGeometry(0.95, 1.05, 0.8, 40), M(P.berry), 0, 0.4, 0);
  put(g, new CylinderGeometry(1.0, 1.0, 0.12, 40), M(P.sun), 0, 0.82, 0);
  const cup = new Group();
  cup.position.y = 0.88;
  g.add(cup);
  const prof = [[0, 0], [0.42, 0], [0.42, 0.1], [0.16, 0.18], [0.1, 0.45], [0.14, 0.56], [0.48, 0.74], [0.56, 1.2], [0.5, 1.24], [0.44, 0.82], [0.0, 0.7]].map(([r, y]) => new Vector2(r, y));
  const gold = goldMat(M);
  put(cup, new LatheGeometry(prof, 48), gold);
  for (const s of [-1, 1]) {
    put(cup, new TorusGeometry(0.2, 0.055, 12, 26, Math.PI * 1.3), gold, s * 0.56, 0.98, 0).rotation.z = s > 0 ? -Math.PI * 0.65 : Math.PI * 0.35;
  }
  put(cup, starGeo(0.2, 0.09, 0.06), gold, 0, 0.5, 0.18, false).scale.setScalar(1.1);
  const halo = new Sprite(new SpriteMaterial({
    map: canvasTex(256, 256, (c, w, h) => {
      const rg = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(255,230,140,.95)'); rg.addColorStop(0.45, 'rgba(255,214,90,.45)'); rg.addColorStop(1, 'rgba(255,214,90,0)');
      c.fillStyle = rg; c.fillRect(0, 0, w, h);
    }),
    depthWrite: false, transparent: true,
  }));
  halo.position.set(0, 1.55, -0.3);
  halo.scale.setScalar(2.4);
  g.add(halo);
  return { g, cup, halo };
}

export function buildBalloon(M: Mats, color: string) {
  const g = new Group();
  put(g, new SphereGeometry(0.62, 40, 30), M(color), 0, 0, 0).scale.set(1, 1.15, 1);
  put(g, new ConeGeometry(0.1, 0.15, 14), M(color), 0, -0.74, 0);
  const curve = new CatmullRomCurve3([new Vector3(0, -0.8, 0), new Vector3(0.12, -1.2, 0), new Vector3(-0.1, -1.6, 0), new Vector3(0.05, -2.0, 0)]);
  put(g, new TubeGeometry(curve, 24, 0.015, 6), M(P.wood), 0, 0, 0, false);
  put(g, new SphereGeometry(0.12, 14, 10), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), -0.25, 0.32, 0.45, false).scale.set(0.8, 1.3, 0.5);
  const q = new Sprite(new SpriteMaterial({
    map: canvasTex(256, 256, (c, w, h) => {
      c.font = '900 208px Nunito, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 24; c.strokeStyle = 'rgba(23,51,38,.35)'; c.strokeText('?', w / 2, h / 2 + 12);
      c.fillStyle = '#fff'; c.fillText('?', w / 2, h / 2 + 12);
    }),
    transparent: true, depthWrite: false,
  }));
  q.scale.setScalar(0.8);
  q.position.set(0, 0.02, 0.66);
  g.add(q);
  return { g, q };
}

export function ribbon(curve: CatmullRomCurve3, width: number, segs: number, y: number) {
  const pos: number[] = [];
  const idx: number[] = [];
  const side = new Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    side.crossVectors(up, curve.getTangentAt(u)).normalize().multiplyScalar(width / 2);
    pos.push(p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tanga: saytdagi Coin.jsx ko'rinishi, 3D holatda */
export function buildCoin(M: Mats) {
  const g = new Group();
  const face = canvasTex(256, 256, (c) => {
    c.scale(256 / 48, 256 / 48); c.translate(0, 1);
    c.fillStyle = '#FFC83D'; c.fillRect(0, -2, 48, 52);
    c.strokeStyle = '#E9A81B'; c.lineWidth = 3; c.beginPath(); c.arc(24, 23, 17, 0, 7); c.stroke();
    c.beginPath(); c.lineJoin = 'round';
    for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 5.2 : 11.5; const a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(24 + Math.cos(a) * r, 23.5 + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#E5A214'; c.lineWidth = 1.4; c.stroke();
  });
  const fm = new MeshToonMaterial({ map: face, gradientMap: M.ramp, emissive: new Color('#5a3a00'), emissiveIntensity: 0.18 });
  const m = new Mesh(new CylinderGeometry(0.5, 0.5, 0.13, 44), [M('#D08F0B'), fm, fm]);
  m.rotation.x = Math.PI / 2;
  m.castShadow = true;
  g.add(m);
  return g;
}
