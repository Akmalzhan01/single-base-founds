import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

// Колдонуучу кыймылды азайтууну сураса (prefers-reduced-motion) — анимация жок
export const reduced = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const COLORS = ['#009746', '#F6B92B', '#2F8FD8', '#E2465A', '#FFD86B', '#8BD3F7'];

// Учкундар: элементтин ичинен (же x, y чекитинен) майда жылдыздар чачырайт.
// Баскычты басканда, жооп тандаганда, жылдыз чыкканда — "сен азаматсың" деген сезим үчүн
export function burst(target, { count = 12, spread = 70, size = 9, colors = COLORS, x, y } = {}) {
  if (reduced() || !target) return;
  const host = typeof target === 'string' ? document.querySelector(target) : target;
  if (!host) return;
  const box = host.getBoundingClientRect();
  const cx = x ?? box.left + box.width / 2;
  const cy = y ?? box.top + box.height / 2;
  const layer = document.createElement('div');
  layer.className = 'burst-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  for (let i = 0; i < count; i += 1) {
    const b = document.createElement('i');
    const star = i % 3 === 0;
    b.className = star ? 'burst-star' : 'burst-dot';
    b.style.left = `${cx}px`;
    b.style.top = `${cy}px`;
    b.style.width = b.style.height = `${star ? size * 1.6 : size}px`;
    b.style.background = colors[i % colors.length];
    layer.appendChild(b);
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const d = spread * (0.55 + Math.random() * 0.6);
    gsap.fromTo(b, { x: 0, y: 0, scale: 0, rotation: 0, opacity: 1 }, {
      x: Math.cos(a) * d,
      y: Math.sin(a) * d - 10,
      scale: 1,
      rotation: (Math.random() - 0.5) * 360,
      duration: 0.55 + Math.random() * 0.25,
      ease: 'power3.out',
    });
    gsap.to(b, { opacity: 0, scale: 0.3, y: `+=${18 + Math.random() * 14}`, delay: 0.45, duration: 0.45, ease: 'power1.in' });
  }
  setTimeout(() => layer.remove(), 1300);
}

// Элементтин бир жолку "секирүүсү"
export function boing(el, amount = 1.12) {
  if (reduced() || !el) return;
  gsap.fromTo(el, { scale: 1 }, { scale: amount, duration: 0.14, yoyo: true, repeat: 1, ease: 'power2.out', overwrite: 'auto' });
}

// "Жок" деп башын чайкоо — ката болгондо
export function shake(el) {
  if (reduced() || !el) return;
  gsap.fromTo(el, { x: 0 }, { keyframes: { x: [-10, 9, -7, 5, -2, 0] }, duration: 0.45, ease: 'power1.out', overwrite: 'auto' });
}

export { gsap, useGSAP };
