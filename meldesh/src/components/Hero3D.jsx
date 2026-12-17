import { useEffect, useRef } from 'react';
import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry,
  DataTexture, DirectionalLight, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Fog, Group, HemisphereLight,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter, PCFSoftShadowMap, PerspectiveCamera, RedFormat,
  Scene, Shape, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import { burst, gsap } from '../lib/motion';

// Башкы беттин 3D дүйнөсү — мелдештин өзү кичинекей оюн катары:
// асманда "?" жазылган шарлар (суроолор). Бала шарды жарса, жылдыз чыгып желекке учат,
// калпакчан төө жол менен кийинки бекетке басат. Үч жылдыз — төө кубокко жетет, майрам!

const P = {
  fur: '#E2B26E', furDark: '#C48F4C', furLight: '#F3D6A2', hoof: '#7A4A1E', ink: '#173326',
  felt: '#009746', berry: '#E2465A', sky: '#2F8FD8', sun: '#F6B92B', gold: '#FFC83D', wool: '#FFFDF5', wood: '#9C6B33',
  grass: '#74CF8C', hillA: '#52BC76', hillB: '#93DBA3', rock: '#8FB7D4', rockB: '#AFCDE4', leaf: '#2E9E5B', leafB: '#45B36A',
  road: '#F4E2B8', roadEdge: '#DCC08A', door: '#B5462F',
};

const STOPS = [0.27, 0.52, 0.76]; // желектер жолдун кайсы жеринде
const START = 0.03;
const END = 0.9;
const BEFORE = 0.065; // төө желектин алдында токтойт — желек көрүнүп турсун
const SPEED = 2.4; // төө секундуна канча бирдик басат
const IDLE_HEADING = -0.55; // токтоп турганда бетин балага бурат

// Мультфильмдей көрүнүш үчүн 3 баскычтуу жарык
function toonRamp() {
  const t = new DataTexture(new Uint8Array([110, 190, 255]), 3, 1, RedFormat);
  t.minFilter = NearestFilter;
  t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  const paint = () => { draw(c.getContext('2d'), w, h); tex.needsUpdate = true; };
  paint();
  document.fonts?.ready.then(paint).catch(() => {});
  return tex;
}

function put(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}

function starGeo(outer = 0.62, inner = 0.28, depth = 0.2) {
  const s = new Shape();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 2 });
  g.center();
  return g;
}

// ===== Калпакчан төө (оң тарапка, +x карап турат) =====
function buildCamel(M) {
  const root = new Group();
  const body = new Group();
  root.add(body);

  const torso = put(body, new SphereGeometry(1, 32, 20), M(P.fur), 0, 1.75, 0);
  torso.scale.set(1.25, 0.7, 0.66);
  const hump = put(body, new SphereGeometry(0.6, 28, 18), M(P.fur), -0.12, 2.32, 0);
  hump.scale.set(1.15, 0.95, 0.85);

  // Шырдак жабуу: кызыл, сары кээрнеги жана кочкор мүйүз оймосу менен
  const rugTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = P.berry; g.fillRect(0, 0, w, h);
    g.fillStyle = P.sun;
    g.fillRect(0, 0, w, 12); g.fillRect(0, h - 12, w, 12);
    g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
    g.strokeStyle = P.wool; g.lineWidth = 8; g.lineCap = 'round';
    for (const cx of [70, 186]) {
      g.beginPath();
      g.moveTo(cx, 100); g.lineTo(cx, 66);
      g.bezierCurveTo(cx, 34, cx - 32, 30, cx - 32, 52); g.bezierCurveTo(cx - 32, 66, cx - 14, 66, cx - 14, 54);
      g.moveTo(cx, 66); g.bezierCurveTo(cx, 34, cx + 32, 30, cx + 32, 52); g.bezierCurveTo(cx + 32, 66, cx + 14, 66, cx + 14, 54);
      g.stroke();
    }
  });
  const rugMat = new MeshToonMaterial({ map: rugTex, gradientMap: M.ramp, side: DoubleSide });
  const rug = put(body, new CylinderGeometry(0.75, 0.75, 1.1, 36, 1, true, -0.4, 3.94), rugMat, -0.1, 1.8, 0);
  rug.rotation.z = Math.PI / 2;

  // Моюн, жоолук, баш
  const neckCurve = new CatmullRomCurve3([new Vector3(0.85, 1.9, 0), new Vector3(1.3, 2.35, 0), new Vector3(1.55, 2.95, 0)]);
  put(body, new TubeGeometry(neckCurve, 16, 0.25, 14), M(P.fur));
  const scarf = put(body, new TorusGeometry(0.28, 0.11, 12, 28), M(P.felt), 1.24, 2.27, 0);
  scarf.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(0.62, 0.78, 0).normalize());
  const knot = put(body, new BoxGeometry(0.14, 0.42, 0.08), M(P.felt), 1.36, 2.02, 0.26);
  knot.rotation.set(0.25, 0, -0.3);

  const head = new Group();
  head.position.set(1.66, 3.08, 0);
  body.add(head);
  const skull = put(head, new SphereGeometry(0.44, 28, 20), M(P.fur));
  skull.scale.set(1.05, 0.92, 0.92);
  const snout = put(head, new SphereGeometry(0.32, 24, 16), M(P.furLight), 0.4, -0.12, 0);
  snout.scale.set(1.15, 0.85, 0.95);
  for (const s of [-1, 1]) put(head, new SphereGeometry(0.045, 8, 6), M(P.ink), 0.73, -0.06, s * 0.11, false);
  const smile = new Group();
  smile.position.set(0.66, -0.25, 0);
  smile.rotation.y = Math.PI / 2;
  head.add(smile);
  const arc = put(smile, new TorusGeometry(0.11, 0.024, 6, 14, Math.PI), M(P.ink), 0, 0, 0, false);
  arc.rotation.z = Math.PI;
  for (const s of [-1, 1]) {
    const cheek = put(head, new SphereGeometry(0.08, 10, 8), M('#F59AA5'), 0.38, -0.08, s * 0.3, false);
    cheek.scale.set(1, 0.6, 0.4);
  }

  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new Group();
    eye.position.set(0.16, 0.12, s * 0.3);
    head.add(eye);
    put(eye, new SphereGeometry(0.12, 16, 12), M(P.wool), 0, 0, 0, false);
    put(eye, new SphereGeometry(0.075, 14, 10), M(P.ink), 0.05, 0, s * 0.07, false);
    put(eye, new SphereGeometry(0.026, 8, 6), new MeshBasicMaterial({ color: '#ffffff' }), 0.08, 0.035, s * 0.135, false);
    eyes.push(eye);
  }
  for (const s of [-1, 1]) {
    const ear = put(head, new SphereGeometry(0.11, 12, 8), M(P.furDark), -0.22, 0.22, s * 0.36);
    ear.scale.set(0.7, 1.5, 0.6);
    ear.rotation.x = s * 0.7;
  }

  // Ак калпак
  const hat = new Group();
  hat.position.set(-0.06, 0.3, 0);
  hat.rotation.z = 0.2;
  head.add(hat);
  const prof = [[0.36, 0], [0.35, 0.1], [0.3, 0.3], [0.21, 0.48], [0.11, 0.6], [0, 0.63]].map(([r, y]) => new Vector2(r, y));
  put(hat, new LatheGeometry(prof, 28), M(P.wool));
  put(hat, new CylinderGeometry(0.4, 0.37, 0.13, 28, 1, true), M.side(P.ink), 0, 0.04, 0);
  put(hat, new SphereGeometry(0.055, 10, 8), M(P.ink), 0, 0.64, 0);

  // Буттар: үстүнөн айланат
  const legs = [];
  for (const [x, z, ph] of [[0.72, 0.3, 0], [0.72, -0.3, Math.PI], [-0.72, 0.3, Math.PI], [-0.72, -0.3, 0]]) {
    const leg = new Group();
    leg.position.set(x, 1.45, z);
    leg.userData.ph = ph;
    body.add(leg);
    put(leg, new CylinderGeometry(0.14, 0.11, 1.4, 12), M(z > 0 ? P.fur : P.furDark), 0, -0.68, 0);
    put(leg, new CylinderGeometry(0.15, 0.16, 0.14, 12), M(P.hoof), 0, -1.38, 0);
    legs.push(leg);
  }
  const tail = new Group();
  tail.position.set(-1.2, 1.95, 0);
  body.add(tail);
  put(tail, new CylinderGeometry(0.05, 0.04, 0.6, 8), M(P.furDark), 0, -0.3, 0, false);
  put(tail, new SphereGeometry(0.1, 10, 8), M(P.hoof), 0, -0.62, 0, false);
  tail.rotation.z = -0.35;

  root.userData = { body, head, legs, eyes, tail, phase: 0, hop: { y: 0 }, size: 0.8 };
  root.scale.setScalar(0.8);
  return root;
}

// ===== Боз үй =====
function buildYurt(M) {
  const g = new Group();
  put(g, new CylinderGeometry(1.3, 1.3, 1.0, 32), M(P.wool), 0, 0.5, 0);
  put(g, new CylinderGeometry(1.325, 1.325, 0.16, 32, 1, true), M.side(P.berry), 0, 0.84, 0, false);
  put(g, new CylinderGeometry(1.318, 1.318, 0.07, 32, 1, true), M.side(P.sun), 0, 0.68, 0, false);
  const dome = put(g, new SphereGeometry(1.36, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(P.wool), 0, 0.98, 0);
  dome.scale.y = 0.6;
  put(g, new CylinderGeometry(0.3, 0.34, 0.14, 20), M(P.wood), 0, 1.8, 0);
  put(g, new BoxGeometry(0.56, 0.78, 0.08), M(P.door), 0, 0.39, 1.29);
  put(g, new BoxGeometry(0.72, 0.09, 0.1), M(P.sun), 0, 0.82, 1.31, false);
  return g;
}

function buildTree(M, kind) {
  const g = new Group();
  put(g, new CylinderGeometry(0.09, 0.13, 0.9, 8), M(P.wood), 0, 0.45, 0);
  if (kind === 'poplar') {
    const c = put(g, new SphereGeometry(0.5, 16, 14), M(P.leaf), 0, 1.75, 0);
    c.scale.set(0.85, 2.3, 0.85);
  } else {
    put(g, new SphereGeometry(0.72, 16, 14), M(P.leafB), 0, 1.35, 0);
    put(g, new SphereGeometry(0.5, 14, 12), M(P.leafB), 0.45, 1.05, 0.15);
  }
  return g;
}

function buildCloud(M) {
  const g = new Group();
  for (const [x, y, r] of [[0, 0, 0.9], [0.9, 0.25, 1.1], [1.9, 0, 0.85], [0.9, -0.3, 0.9], [-0.75, -0.2, 0.6]]) {
    put(g, new SphereGeometry(r, 16, 12), M('#FFFFFF'), x, y, 0, false);
  }
  g.scale.set(1, 0.72, 0.6);
  return g;
}

function buildFlag(M, color, n) {
  const g = new Group();
  put(g, new CylinderGeometry(0.05, 0.06, 2.4, 10), M(P.wood), 0, 1.2, 0);
  put(g, new SphereGeometry(0.09, 10, 8), M(P.sun), 0, 2.44, 0);
  const tex = canvasTex(128, 96, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = '900 72px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), w / 2, h / 2 + 5);
  });
  const cloth = new Group();
  cloth.position.set(0.05, 2.02, 0);
  g.add(cloth);
  put(cloth, new BoxGeometry(0.95, 0.68, 0.04), new MeshToonMaterial({ map: tex, gradientMap: M.ramp }), 0.48, 0, 0);
  g.userData = { cloth };
  return g;
}

// ===== Кубок жана тепкич =====
function buildPrize(M) {
  const g = new Group();
  put(g, new CylinderGeometry(0.95, 1.05, 0.8, 32), M(P.berry), 0, 0.4, 0);
  put(g, new CylinderGeometry(1.0, 1.0, 0.12, 32), M(P.sun), 0, 0.82, 0);
  const cup = new Group();
  cup.position.y = 0.88;
  g.add(cup);
  const prof = [[0, 0], [0.42, 0], [0.42, 0.1], [0.16, 0.18], [0.1, 0.45], [0.14, 0.56], [0.48, 0.74], [0.56, 1.2], [0.5, 1.24], [0.44, 0.82], [0.0, 0.7]]
    .map(([r, y]) => new Vector2(r, y));
  const gold = new MeshToonMaterial({ color: new Color(P.gold), gradientMap: M.ramp, side: DoubleSide, emissive: new Color('#7a4f00'), emissiveIntensity: 0.25 });
  put(cup, new LatheGeometry(prof, 36), gold);
  for (const s of [-1, 1]) {
    const h = put(cup, new TorusGeometry(0.2, 0.055, 8, 18, Math.PI * 1.3), gold, s * 0.56, 0.98, 0);
    h.rotation.z = s > 0 ? -Math.PI * 0.65 : Math.PI * 0.35;
  }
  const star = put(cup, starGeo(0.2, 0.09, 0.06), gold, 0, 0.5, 0.18, false);
  star.scale.setScalar(1.1);
  const halo = new Sprite(new SpriteMaterial({
    map: canvasTex(128, 128, (c, w, h) => {
      const rg = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(255,230,140,.95)'); rg.addColorStop(0.45, 'rgba(255,214,90,.45)'); rg.addColorStop(1, 'rgba(255,214,90,0)');
      c.fillStyle = rg; c.fillRect(0, 0, w, h);
    }),
    depthWrite: false,
    transparent: true,
  }));
  halo.position.set(0, 1.55, -0.3);
  halo.scale.setScalar(2.4);
  g.add(halo);
  g.userData = { cup, halo };
  return g;
}

// ===== "?" шары =====
function buildBalloon(M, color) {
  const g = new Group();
  const inner = new Group();
  g.add(inner);
  const ball = put(inner, new SphereGeometry(0.62, 28, 20), M(color), 0, 0, 0);
  ball.scale.set(1, 1.15, 1);
  put(inner, new ConeGeometry(0.1, 0.15, 10), M(color), 0, -0.74, 0);
  const curve = new CatmullRomCurve3([new Vector3(0, -0.8, 0), new Vector3(0.12, -1.2, 0), new Vector3(-0.1, -1.6, 0), new Vector3(0.05, -2.0, 0)]);
  put(inner, new TubeGeometry(curve, 20, 0.015, 5), M(P.wood), 0, 0, 0, false);
  const shine = put(inner, new SphereGeometry(0.12, 10, 8), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), -0.25, 0.32, 0.45, false);
  shine.scale.set(0.8, 1.3, 0.5);
  const q = new Sprite(new SpriteMaterial({
    map: canvasTex(128, 128, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.font = '900 104px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 12; c.strokeStyle = 'rgba(23,51,38,.35)'; c.strokeText('?', w / 2, h / 2 + 6);
      c.fillStyle = '#fff'; c.fillText('?', w / 2, h / 2 + 6);
    }),
    depthTest: false,
    transparent: true,
  }));
  q.scale.setScalar(0.8);
  q.position.set(0, 0.02, 0.4);
  q.renderOrder = 2;
  inner.add(q);
  g.userData = { inner };
  return g;
}

// Жол: кум түстүү тилке, ийри сызык боюнча
function ribbon(curve, width, segs, y) {
  const pos = [];
  const idx = [];
  const up = new Vector3(0, 1, 0);
  const side = new Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    side.crossVectors(up, curve.getTangentAt(u)).normalize().multiplyScalar(width / 2);
    pos.push(p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export default function Hero3D({ onFail, onReady, onStars, onWin }) {
  const host = useRef(null);
  const cb = useRef({});
  cb.current = { onFail, onReady, onStars, onWin };

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    let renderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      cb.current.onFail?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;opacity:0;transition:opacity .6s';
    el.appendChild(canvas);

    const scene = new Scene();
    scene.fog = new Fog('#E3F3FF', 26, 62);
    const camera = new PerspectiveCamera(30, 1, 0.1, 120);
    scene.add(new HemisphereLight(0xffffff, 0xcfeeda, 1.35));
    const sunLight = new DirectionalLight(0xfff1d0, 1.9);
    sunLight.position.set(7, 14, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    Object.assign(sunLight.shadow.camera, { left: -13, right: 13, top: 9, bottom: -9, near: 1, far: 45 });
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);

    const ramp = toonRamp();
    const mats = new Map();
    const M = (c) => {
      if (!mats.has(c)) mats.set(c, new MeshToonMaterial({ color: new Color(c), gradientMap: ramp }));
      return mats.get(c);
    };
    M.ramp = ramp;
    M.side = (c) => {
      const k = `side${c}`;
      if (!mats.has(k)) mats.set(k, new MeshToonMaterial({ color: new Color(c), gradientMap: ramp, side: DoubleSide }));
      return mats.get(k);
    };

    // ----- Жер, адырлар, Ала-Тоо -----
    const ground = put(scene, new CircleGeometry(60, 48), M(P.grass), 0, 0, 0);
    ground.rotation.x = -Math.PI / 2;
    ground.castShadow = false;
    for (const [x, z, sx, sy, sz, c] of [
      [-13, -9, 9, 2.4, 4, P.hillA], [-2, -11, 10, 3, 4.5, P.hillB], [11, -9.5, 9, 2.6, 4, P.hillA],
      [22, -12, 9, 3.2, 4, P.hillB], [-24, -12, 9, 3, 4, P.hillB],
    ]) {
      const h = put(scene, new SphereGeometry(1, 28, 16), M(c), x, -0.3, z);
      h.scale.set(sx, sy, sz);
      h.castShadow = false;
    }
    for (const [x, z, r, hgt, c] of [
      [-22, -24, 7, 10, P.rockB], [-12, -22, 6.5, 12, P.rock], [-1, -26, 8, 14, P.rockB], [9, -22, 6, 11, P.rock],
      [19, -25, 7.5, 13, P.rockB], [30, -23, 7, 10, P.rock], [-32, -22, 6, 9, P.rock],
    ]) {
      const segs = 7;
      put(scene, new ConeGeometry(r, hgt, segs), M(c), x, hgt / 2 - 0.5, z, false);
      const k = 0.3;
      put(scene, new ConeGeometry(r * k * 1.02, hgt * k, segs), M('#FFFFFF'), x, hgt - 0.5 - (hgt * k) / 2 + 0.02, z, false);
    }
    const sunDisc = new Mesh(new CircleGeometry(2.2, 40), new MeshBasicMaterial({ color: P.sun, fog: false }));
    sunDisc.position.set(16, 13, -30);
    scene.add(sunDisc);

    const clouds = [[-10, 8.4, -14, 1.1], [4, 9.6, -18, 1.4], [15, 7.6, -12, 0.9], [-20, 10, -20, 1.3]].map(([x, y, z, s]) => {
      const c = buildCloud(M);
      c.position.set(x, y, z);
      c.scale.multiplyScalar(s);
      scene.add(c);
      return c;
    });

    // ----- Жол, боз үй, теректер -----
    const curve = new CatmullRomCurve3([
      new Vector3(-7.6, 0, 2.6), new Vector3(-5.2, 0, 3.3), new Vector3(-2.6, 0, 2.0), new Vector3(0.2, 0, 2.9),
      new Vector3(2.8, 0, 1.6), new Vector3(5.0, 0, 1.9), new Vector3(7.0, 0, 0.9),
    ]);
    const roadLen = curve.getLength();
    put(scene, ribbon(curve, 1.75, 120, 0.015), M.side(P.roadEdge), 0, 0, 0, false).receiveShadow = true;
    put(scene, ribbon(curve, 1.4, 120, 0.03), M.side(P.road), 0, 0, 0, false).receiveShadow = true;

    const yurt = buildYurt(M);
    yurt.position.set(-7.4, 0, -0.9);
    yurt.rotation.y = 0.35;
    scene.add(yurt);
    for (const [x, z, k] of [[-10.2, -1.6, 'poplar'], [-4.4, -2.8, 'round'], [-1.4, -3.6, 'poplar'], [-0.6, -3.2, 'poplar'],
      [3.6, -3.4, 'round'], [9.6, -1.8, 'poplar'], [10.4, -2.6, 'poplar'], [-12.6, -3, 'round'], [13, -3.5, 'round']]) {
      const t = buildTree(M, k);
      t.position.set(x, 0, z);
      scene.add(t);
    }

    const flags = STOPS.map((u, i) => {
      const f = buildFlag(M, [P.berry, P.sky, P.felt][i], i + 1);
      const p = curve.getPointAt(u);
      f.position.set(p.x, 0, p.z - 1.25);
      f.userData.phase = i * 1.3;
      f.userData.u = u;
      scene.add(f);
      return f;
    });

    const prize = buildPrize(M);
    const endP = curve.getPointAt(1);
    prize.position.set(endP.x + 1.5, 0, endP.z - 1.2);
    scene.add(prize);

    const camel = buildCamel(M);
    scene.add(camel);

    // ----- "?" шарлары -----
    // x — көрүнгөн асмандын кайсы бөлүгүндө (-1..1): шарлар камера менен бирге жүрөт, дайыма көрүнөт
    const SPOTS = [[-0.78, 4.5, 1.2], [0, 5.25, 0.6], [0.8, 4.6, 1.0]];
    const COLORS = [P.berry, P.sky, P.felt];
    const balloons = SPOTS.map(([x, y, z], i) => {
      const b = buildBalloon(M, COLORS[i]);
      b.userData.frac = x;
      b.userData.y0 = y;
      b.userData.base = new Vector3(x * 5, y, z);
      b.userData.phase = i * 2.1;
      b.userData.alive = false;
      b.position.copy(b.userData.base);
      b.scale.setScalar(0.001);
      scene.add(b);
      return b;
    });

    // Чогултулган жылдыздар (желектин учунда турат)
    const starMat = new MeshToonMaterial({ color: new Color(P.gold), gradientMap: ramp, emissive: new Color('#7a4f00'), emissiveIntensity: 0.3 });
    const sGeo = starGeo();
    const stars = [];

    // ----- Камера: телефондо да, кенен экранда да бардыгы көрүнөт -----
    // Тар экранда (телефон) бүт жол батпайт — камера төөнүн артынан жылат
    const camBase = new Vector3();
    const look = new Vector3(0, 2.2, 0);
    const WORLD = 9.8;
    const view = { halfW: 10, center: 0 };
    let pxPerUnit = 40;
    const layout = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const tan = Math.tan((camera.fov * Math.PI) / 360);
      const dist = Math.max(11 / 2 / (tan * camera.aspect), 8.6 / 2 / tan);
      camBase.set(0, 2.2 + dist * 0.2, dist);
      camera.position.set(view.center, camBase.y, camBase.z);
      view.halfW = tan * dist * camera.aspect;
      // Телефондо жогорку бурчта оюн тактасы турат — шарлар бир аз төмөнүрөөк
      const lift = camera.aspect < 1.8 ? 0.75 : 0;
      balloons.forEach((b) => { b.userData.base.y = b.userData.y0 - lift; });
      camera.updateProjectionMatrix();
      pxPerUnit = h / (2 * tan * dist);
    };
    layout();

    const toScreen = (v) => {
      const r = el.getBoundingClientRect();
      const p = v.clone().project(camera);
      return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
    };

    // ----- Оюндун абалы -----
    const game = { stars: 0, u: START, target: START, won: false, heading: IDLE_HEADING, lastTouch: performance.now(), poke: 0 };
    const placeCamel = () => {
      const p = curve.getPointAt(game.u);
      camel.position.set(p.x, camel.userData.hop.y, p.z);
    };
    placeCamel();

    const tl = [];
    const later = (fn, ms) => { const id = setTimeout(fn, ms); tl.push(id); return id; };

    const inflate = (b, delay) => {
      b.userData.alive = true;
      b.position.copy(b.userData.base).add(new Vector3(0, -1.5, 0));
      gsap.to(b.position, { y: b.userData.base.y, duration: 1.2, delay, ease: 'elastic.out(1, 0.5)' });
      gsap.fromTo(b.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.7, delay, ease: 'back.out(2.2)' });
    };

    const flyStar = (from, flag, idx) => {
      const s = new Mesh(sGeo, starMat);
      s.castShadow = true;
      s.position.copy(from);
      s.scale.setScalar(0.2);
      scene.add(s);
      stars.push(s);
      const to = flag.position.clone().add(new Vector3(0, 2.85, 0));
      const ctrl = from.clone().lerp(to, 0.5).add(new Vector3(0, 2.2, 0.8));
      const st = { p: 0 };
      gsap.to(s.scale, { x: 0.55, y: 0.55, z: 0.55, duration: 0.4, ease: 'back.out(3)' });
      gsap.to(st, {
        p: 1,
        duration: 1.0,
        delay: 0.1,
        ease: 'power2.inOut',
        onUpdate: () => {
          const q = 1 - st.p;
          s.position.set(
            q * q * from.x + 2 * q * st.p * ctrl.x + st.p * st.p * to.x,
            q * q * from.y + 2 * q * st.p * ctrl.y + st.p * st.p * to.y,
            q * q * from.z + 2 * q * st.p * ctrl.z + st.p * st.p * to.z,
          );
          s.rotation.y = st.p * Math.PI * 4;
        },
        onComplete: () => {
          gsap.fromTo(flag.scale, { x: 1, y: 1, z: 1 }, { keyframes: { y: [1.2, 0.92, 1.04, 1] }, duration: 0.6, ease: 'power1.out' });
          const sp = toScreen(to);
          burst(el, { x: sp.x, y: sp.y, count: 12, spread: 60, colors: ['#FFC83D', '#FFD86B', '#FFFFFF', COLORS[idx]] });
        },
      });
    };

    const pop = (b) => {
      if (!b.userData.alive || game.won) return;
      b.userData.alive = false;
      game.lastTouch = performance.now();
      const sp = toScreen(b.position);
      burst(el, { x: sp.x, y: sp.y, count: 18, spread: 90 });
      gsap.killTweensOf(b.scale);
      gsap.timeline()
        .to(b.scale, { x: 1.3, y: 1.3, z: 1.3, duration: 0.09, ease: 'power2.out' })
        .to(b.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.12, ease: 'power2.in' });
      const idx = game.stars;
      game.stars += 1;
      cb.current.onStars?.(game.stars);
      flyStar(b.position.clone(), flags[idx], idx);
      game.target = game.stars >= STOPS.length ? END : STOPS[idx] - BEFORE;
    };

    const hop = (times = 1) => {
      const h = camel.userData.hop;
      gsap.killTweensOf(h);
      const tlh = gsap.timeline();
      for (let i = 0; i < times; i += 1) {
        tlh.to(h, { y: 0.9, duration: 0.24, ease: 'power2.out' }).to(h, { y: 0, duration: 0.26, ease: 'bounce.out' });
      }
    };

    const reset = () => {
      const sp = toScreen(camel.position.clone().add(new Vector3(0, 1.2, 0)));
      burst(el, { x: sp.x, y: sp.y, count: 14, spread: 70 });
      gsap.to(camel.scale, {
        x: 0.001, y: 0.001, z: 0.001, duration: 0.3, ease: 'back.in(2)',
        onComplete: () => {
          game.u = START; game.target = START; game.heading = IDLE_HEADING;
          placeCamel();
          gsap.to(camel.scale, { x: camel.userData.size, y: camel.userData.size, z: camel.userData.size, duration: 0.7, ease: 'elastic.out(1, 0.5)' });
        },
      });
      stars.splice(0).forEach((s, i) => {
        gsap.to(s.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3, delay: i * 0.08, ease: 'back.in(2)', onComplete: () => scene.remove(s) });
      });
      game.stars = 0;
      game.won = false;
      cb.current.onStars?.(0);
      cb.current.onWin?.(false);
      balloons.forEach((b, i) => inflate(b, 0.5 + i * 0.25));
      game.lastTouch = performance.now();
    };

    const win = () => {
      game.won = true;
      cb.current.onWin?.(true);
      hop(3);
      const { cup, halo } = prize.userData;
      gsap.to(cup.rotation, { y: `+=${Math.PI * 4}`, duration: 1.6, ease: 'power3.out' });
      gsap.fromTo(cup.position, { y: 0.88 }, { y: 1.5, duration: 0.4, yoyo: true, repeat: 1, ease: 'power2.out' });
      gsap.fromTo(halo.scale, { x: 2.4, y: 2.4 }, { x: 4.2, y: 4.2, duration: 0.5, yoyo: true, repeat: 3, ease: 'sine.inOut' });
      [0, 350, 700].forEach((ms, i) => later(() => {
        const sp = toScreen(prize.position.clone().add(new Vector3(0, 2, 0)));
        burst(el, { x: sp.x + (i - 1) * 40, y: sp.y - i * 10, count: 26, spread: 150 });
      }, ms));
      later(reset, 4200);
    };

    // ----- Басуу (шар, төө, кубок) -----
    const pointer = new Vector2(0, 0);
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const near = (x, y, v, radius) => {
      const s = toScreen(v);
      return Math.hypot(s.x - x, s.y - y) <= radius * pxPerUnit + 14;
    };
    const pick = (e) => {
      const b = balloons.find((o) => o.userData.alive && near(e.clientX, e.clientY, o.position, 0.8));
      if (b) return { kind: 'balloon', b };
      if (near(e.clientX, e.clientY, camel.position.clone().add(new Vector3(0, 1.5, 0)), 1.2)) return { kind: 'camel' };
      if (near(e.clientX, e.clientY, prize.position.clone().add(new Vector3(0, 1.4, 0)), 0.9)) return { kind: 'prize' };
      return null;
    };
    const onClick = (e) => {
      const hit = pick(e);
      if (!hit) return;
      if (hit.kind === 'balloon') pop(hit.b);
      else if (hit.kind === 'camel') {
        if (game.u >= game.target) hop(1);
        burst(el, { x: e.clientX, y: e.clientY, count: 10, spread: 60 });
      } else {
        gsap.to(prize.userData.cup.rotation, { y: `+=${Math.PI * 2}`, duration: 1, ease: 'power3.out' });
        burst(el, { x: e.clientX, y: e.clientY, count: 12, spread: 70, colors: ['#FFC83D', '#FFD86B', '#FFFFFF'] });
      }
    };
    const onHover = (e) => { canvas.style.cursor = pick(e) ? 'pointer' : 'default'; };
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('pointermove', onHover, { passive: true });

    // Көрүнбөй турганда тартпайт (батарейка үнөмдөлөт)
    let visible = true;
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(el);
    const ro = new ResizeObserver(layout);
    ro.observe(el);

    // Бир гана башталыш: шарлар биринин артынан бири үйлөнүп чыгат, төө секирип салам берет
    balloons.forEach((b, i) => inflate(b, 0.5 + i * 0.22));
    later(() => hop(1), 900);

    let raf;
    let last = performance.now();
    const t0 = last;
    let nextBlink = t0 + 2000;
    let first = true;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;

      // Камеранын борбору: бүт дүйнө батса — ортодо, батпаса — төөнү ээрчийт
      const room = Math.max(0, WORLD - view.halfW);
      const wantCenter = Math.max(-room, Math.min(room, camel.position.x + 1.6));
      view.center += (wantCenter - view.center) * Math.min(1, dt * 2.2);
      const spread = Math.min(5.2, view.halfW * 0.82 - 0.9);

      // Шарлар калкыйт; көпкө тийбесе бирөө "мени бас" деп селкинет
      for (const b of balloons) {
        const { base, phase, inner } = b.userData;
        base.x = view.center + b.userData.frac * spread;
        if (b.userData.alive) {
          b.position.x = base.x + Math.sin(t * 0.6 + phase) * 0.15;
          if (!gsap.isTweening(b.position)) b.position.y = base.y + Math.sin(t * 1.2 + phase) * 0.18;
        }
        inner.rotation.z = Math.sin(t * 0.9 + phase) * 0.1 + (b.userData.wiggle || 0);
      }
      if (!game.won && now - game.lastTouch > 5500) {
        game.lastTouch = now;
        const alive = balloons.filter((b) => b.userData.alive);
        const b = alive[game.poke % Math.max(1, alive.length)];
        game.poke += 1;
        if (b) gsap.fromTo(b.userData, { wiggle: 0 }, { keyframes: { wiggle: [0.35, -0.3, 0.22, -0.12, 0] }, duration: 0.9, ease: 'power1.inOut' });
      }

      // Төө жол менен басат
      const ud = camel.userData;
      const walking = game.u < game.target - 1e-4;
      if (walking) {
        game.u = Math.min(game.target, game.u + (SPEED / roadLen) * dt);
        const tg = curve.getTangentAt(game.u);
        const want = Math.atan2(-tg.z, tg.x);
        game.heading += (want - game.heading) * Math.min(1, dt * 8);
        ud.phase += dt * 9;
        if (game.u >= END - 1e-4 && game.stars >= STOPS.length && !game.won) win();
      } else {
        const want = game.won ? IDLE_HEADING - 0.25 : IDLE_HEADING;
        game.heading += (want - game.heading) * Math.min(1, dt * 3);
      }
      camel.rotation.y = game.heading;
      placeCamel();
      ud.legs.forEach((leg) => {
        const swing = walking ? Math.sin(ud.phase + leg.userData.ph) * 0.5 : 0;
        leg.rotation.z += (swing - leg.rotation.z) * Math.min(1, dt * 12);
      });
      ud.body.position.y = walking ? Math.abs(Math.sin(ud.phase)) * 0.08 : Math.sin(t * 2) * 0.025;
      ud.head.rotation.z = walking ? Math.sin(ud.phase * 2) * 0.05 : Math.sin(t * 1.3) * 0.06;
      ud.tail.rotation.x = Math.sin(t * 3) * 0.25;
      if (now > nextBlink) {
        ud.eyes.forEach((e) => gsap.fromTo(e.scale, { y: 1 }, { y: 0.1, duration: 0.08, yoyo: true, repeat: 1 }));
        nextBlink = now + 2200 + Math.random() * 2600;
      }

      // Желектер желге булгалат, кубок жай айланат
      for (const f of flags) f.userData.cloth.rotation.y = Math.sin(t * 2.2 + f.userData.phase) * 0.25;
      const { cup, halo } = prize.userData;
      if (!gsap.isTweening(cup.rotation)) cup.rotation.y += dt * 0.6;
      if (!game.won) halo.material.opacity = 0.75 + Math.sin(t * 2.4) * 0.2;
      for (const s of stars) if (!gsap.isTweening(s.scale)) s.rotation.y += dt * 2;
      for (const c of clouds) {
        c.position.x += dt * 0.35;
        if (c.position.x > 32) c.position.x = -32;
      }

      camera.position.x += (view.center + pointer.x * 0.6 - camera.position.x) * 0.06;
      camera.position.y += (camBase.y + pointer.y * 0.3 - camera.position.y) * 0.04;
      look.x = view.center;
      camera.lookAt(look);
      renderer.render(scene, camera);
      if (first) {
        first = false;
        canvas.style.opacity = '1';
        cb.current.onReady?.();
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      tl.forEach(clearTimeout);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      const tweened = [camel.scale, camel.userData.hop, prize.userData.cup.rotation, prize.userData.cup.position, prize.userData.halo.scale];
      scene.traverse((o) => { tweened.push(o.position, o.scale, o.rotation, o.userData); });
      gsap.killTweensOf(tweened);
      scene.traverse((m) => {
        m.geometry?.dispose();
        if (m.material) [].concat(m.material).forEach((x) => { x.map?.dispose(); x.dispose(); });
      });
      sGeo.dispose();
      starMat.dispose();
      ramp.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return <div ref={host} className="absolute inset-0" aria-hidden />;
}
