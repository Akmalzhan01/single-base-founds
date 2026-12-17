import { useEffect, useRef } from 'react';
import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DataTexture, DirectionalLight, ExtrudeGeometry,
  Group, HemisphereLight, Mesh, MeshToonMaterial, NearestFilter, PerspectiveCamera, Raycaster, RedFormat,
  Scene, Shape, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { burst, gsap } from '../lib/motion';

// Башкы беттин асманы: Ала-Тоонун үстүндө калкып жүргөн 3D белектер, жылдыздар, медалдар, шарлар.
// "Көптөгөн белектерди утуп ал" — ушуну көзгө көрсөтөт. Баланы басса, белек айланып учкун чачат.

// Мультфильмдей көрүнүш үчүн 3 баскычтуу жарык
function toonRamp() {
  const t = new DataTexture(new Uint8Array([90, 175, 255]), 3, 1, RedFormat);
  t.minFilter = NearestFilter;
  t.magFilter = NearestFilter;
  t.needsUpdate = true;
  return t;
}

function build(kind, ramp) {
  const mat = (c) => new MeshToonMaterial({ color: new Color(c), gradientMap: ramp });
  const g = new Group();
  if (kind.startsWith('gift')) {
    const [body, ribbon] = kind === 'gift-red' ? ['#E2465A', '#F6B92B'] : kind === 'gift-blue' ? ['#2F8FD8', '#FFD86B'] : ['#009746', '#E2465A'];
    g.add(new Mesh(new BoxGeometry(1, 0.9, 1), mat(body)));
    const lid = new Mesh(new BoxGeometry(1.1, 0.22, 1.1), mat(body));
    lid.position.y = 0.5;
    g.add(lid);
    const r = mat(ribbon);
    const a = new Mesh(new BoxGeometry(1.13, 1.16, 0.2), r);
    const b = new Mesh(new BoxGeometry(0.2, 1.16, 1.13), r);
    a.position.y = b.position.y = 0.06;
    g.add(a, b);
    for (const s of [-1, 1]) {
      const bow = new Mesh(new TorusGeometry(0.17, 0.065, 8, 18), r);
      bow.position.set(s * 0.16, 0.74, 0);
      bow.rotation.set(0, 0, s * 0.7);
      g.add(bow);
    }
  } else if (kind === 'star') {
    const s = new Shape();
    for (let i = 0; i < 10; i += 1) {
      const rr = i % 2 ? 0.27 : 0.62;
      const an = Math.PI / 2 + (i * Math.PI) / 5;
      if (i) s.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); else s.moveTo(Math.cos(an) * rr, Math.sin(an) * rr);
    }
    const geo = new ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 2 });
    geo.center();
    g.add(new Mesh(geo, mat('#F6B92B')));
  } else if (kind === 'medal') {
    const disc = new Mesh(new CylinderGeometry(0.5, 0.5, 0.13, 36), mat('#F6B92B'));
    disc.rotation.x = Math.PI / 2;
    const inner = new Mesh(new CylinderGeometry(0.33, 0.33, 0.16, 36), mat('#FFD86B'));
    inner.rotation.x = Math.PI / 2;
    const l = new Mesh(new BoxGeometry(0.22, 0.75, 0.05), mat('#2F8FD8'));
    const r = new Mesh(new BoxGeometry(0.22, 0.75, 0.05), mat('#E2465A'));
    l.position.set(-0.17, 0.72, -0.03); l.rotation.z = -0.38;
    r.position.set(0.17, 0.72, -0.03); r.rotation.z = 0.38;
    g.add(disc, inner, l, r);
  } else {
    const color = kind === 'balloon-red' ? '#E2465A' : kind === 'balloon-blue' ? '#2F8FD8' : '#F6B92B';
    const ball = new Mesh(new SphereGeometry(0.48, 28, 20), mat(color));
    ball.scale.set(1, 1.18, 1);
    const knot = new Mesh(new ConeGeometry(0.09, 0.13, 10), mat(color));
    knot.position.y = -0.6;
    const curve = new CatmullRomCurve3([new Vector3(0, -0.65, 0), new Vector3(0.1, -1, 0), new Vector3(-0.08, -1.35, 0), new Vector3(0.04, -1.7, 0)]);
    const string = new Mesh(new TubeGeometry(curve, 20, 0.014, 5), mat('#8A5A2B'));
    g.add(ball, knot, string);
  }
  return g;
}

// x, y — асмандагы орду (-1..1, 1 — жогору), wide — кенен экранда гана
const SLOTS = [
  { kind: 'gift-red', x: -0.78, y: 0.5, s: 1.05 },
  { kind: 'star', x: -0.42, y: 0.78, s: 0.95 },
  { kind: 'balloon-blue', x: -0.12, y: 0.42, s: 0.9 },
  { kind: 'medal', x: 0.2, y: 0.74, s: 1 },
  { kind: 'gift-blue', x: 0.48, y: 0.36, s: 0.95 },
  { kind: 'balloon-red', x: 0.86, y: 0.62, s: 0.85 },
  { kind: 'star', x: -0.95, y: 0.1, s: 0.7, wide: true },
  { kind: 'gift-green', x: -0.3, y: 0.08, s: 0.75, wide: true },
  { kind: 'balloon-sun', x: 0.32, y: 0.05, s: 0.75, wide: true },
  { kind: 'star', x: 0.66, y: 0.02, s: 0.65, wide: true },
];

export default function Hero3D({ onFail }) {
  const host = useRef(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return undefined;
    let renderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      onFail?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';

    const scene = new Scene();
    const camera = new PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 12);
    scene.add(new HemisphereLight(0xffffff, 0xbfe6ff, 1.25));
    const sun = new DirectionalLight(0xfff4d6, 1.8);
    sun.position.set(4, 6, 5);
    scene.add(sun);

    const ramp = toonRamp();
    const items = SLOTS.map((slot, i) => {
      const obj = build(slot.kind, ramp);
      obj.userData = { slot, phase: i * 1.7, spin: (i % 2 ? 1 : -1) * (0.25 + (i % 3) * 0.12) };
      obj.traverse((m) => { m.userData.root = obj; });
      scene.add(obj);
      return obj;
    });

    // Өлчөмгө жараша жайгаштыруу: телефондо азыраак, чоңураак
    let halfW = 1;
    let halfH = 1;
    const layout = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      halfW = halfH * camera.aspect;
      const wide = w >= 720;
      const k = wide ? 1 : 0.82;
      for (const o of items) {
        const { slot } = o.userData;
        o.visible = wide || !slot.wide;
        o.userData.base = new Vector3(slot.x * (halfW - 0.9), slot.y * (halfH - 0.7), 0);
        o.userData.size = slot.s * k;
        if (!o.userData.entered) o.scale.setScalar(0.001);
        else o.scale.setScalar(o.userData.size);
      }
    };
    layout();

    // Бир гана көрүнүш: белектер асмандан түшүп, ордуна "секирип" калат
    items.forEach((o, i) => {
      o.position.copy(o.userData.base).add(new Vector3(0, halfH + 2, 0));
      gsap.to(o.position, { y: o.userData.base.y, duration: 1.1, delay: 0.15 + i * 0.09, ease: 'bounce.out' });
      gsap.to(o.scale, {
        x: o.userData.size, y: o.userData.size, z: o.userData.size, duration: 0.7, delay: 0.15 + i * 0.09, ease: 'back.out(2)',
        onComplete: () => { o.userData.entered = true; },
      });
    });

    // Чычкан/манжа менен бир аз кыйшаят
    const pointer = new Vector2(0, 0);
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    // Белекти басуу
    const ray = new Raycaster();
    const hit = (e) => {
      const r = el.getBoundingClientRect();
      const p = new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
      ray.setFromCamera(p, camera);
      const found = ray.intersectObjects(items.filter((o) => o.visible), true)[0];
      return found?.object.userData.root || null;
    };
    const onDown = (e) => {
      const o = hit(e);
      if (!o) return;
      const s = o.userData.size;
      gsap.timeline()
        .to(o.scale, { x: s * 1.4, y: s * 0.75, z: s * 1.4, duration: 0.1, ease: 'power2.out' })
        .to(o.scale, { x: s, y: s, z: s, duration: 0.8, ease: 'elastic.out(1.1, 0.35)' });
      gsap.to(o.rotation, { y: `+=${Math.PI * 2}`, duration: 0.9, ease: 'power3.out' });
      gsap.to(o.userData.base, { y: o.userData.base.y + 0.5, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' });
      burst(el, { x: e.clientX, y: e.clientY, count: 14, spread: 80 });
    };
    const onHover = (e) => { renderer.domElement.style.cursor = hit(e) ? 'pointer' : 'default'; };
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onHover, { passive: true });

    // Көрүнбөй турганда тартпайт (батарейка үнөмдөлөт)
    let visible = true;
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; });
    io.observe(el);
    const ro = new ResizeObserver(layout);
    ro.observe(el);

    let raf;
    let last = performance.now();
    const t0 = last;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) { last = now; return; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      for (const o of items) {
        if (!o.visible || !o.userData.entered) continue;
        const { base, phase, spin } = o.userData;
        o.position.x = base.x + Math.sin(t * 0.5 + phase) * 0.12;
        o.position.y = base.y + Math.sin(t * 1.1 + phase) * 0.2;
        o.rotation.y += dt * spin;
        o.rotation.z = Math.sin(t * 0.8 + phase) * 0.12;
        o.rotation.x = Math.cos(t * 0.6 + phase) * 0.1;
      }
      camera.position.x += (pointer.x * 0.7 + Math.sin(t * 0.2) * 0.3 - camera.position.x) * 0.04;
      camera.position.y += (pointer.y * 0.45 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      items.forEach((o) => { gsap.killTweensOf([o.position, o.scale, o.rotation, o.userData.base]); });
      scene.traverse((m) => {
        m.geometry?.dispose();
        if (m.material) [].concat(m.material).forEach((x) => x.dispose());
      });
      ramp.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [onFail]);

  return <div ref={host} className="absolute inset-x-0 top-0 bottom-6" aria-hidden />;
}
