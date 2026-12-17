import { useEffect, useMemo, useRef, useState } from 'react';
import { burst } from '../lib/motion';
import { Star } from 'lucide-react';

const COLORS = ['#009746', '#F6B92B', '#2F8FD8', '#E2465A', '#8BD3F7', '#FFD86B'];

// Бир жолу жаадырылуучу конфетти (reduced-motion болсо CSS аны жашырат)
export function Confetti({ count = 70 }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setOn(false), 4500);
    return () => clearTimeout(id);
  }, []);
  const bits = useMemo(() => Array.from({ length: count }, (_, i) => ({
    left: Math.random() * 100,
    delay: Math.random() * 0.8,
    dur: 2.2 + Math.random() * 1.6,
    dx: `${(Math.random() - 0.5) * 160}px`,
    rot: `${(Math.random() - 0.5) * 1080}deg`,
    color: COLORS[i % COLORS.length],
    round: i % 3 === 0,
  })), [count]);
  if (!on) return null;
  return (
    <div className="confetti" aria-hidden>
      {bits.map((b, i) => (
        <i
          key={i}
          style={{
            left: `${b.left}%`, background: b.color, animationDelay: `${b.delay}s`, animationDuration: `${b.dur}s`,
            '--dx': b.dx, '--rot': b.rot, borderRadius: b.round ? '999px' : undefined,
          }}
        />
      ))}
    </div>
  );
}

// Пайызга жараша 0–3 жылдыз
export const starsFor = (score, max) => {
  const p = max ? score / max : 0;
  return p >= 0.9 ? 3 : p >= 0.6 ? 2 : p >= 0.3 ? 1 : 0;
};

export function Stars({ n, label, celebrate = false }) {
  const refs = useRef([]);
  // Ар бир жылдыз "конгондо" учкун чачат
  useEffect(() => {
    if (!celebrate) return undefined;
    const ids = Array.from({ length: n }, (_, i) => setTimeout(() => burst(refs.current[i], { count: 12, spread: 70 }), (0.55 + i * 0.25) * 1000));
    return () => ids.forEach(clearTimeout);
  }, [celebrate, n]);
  return (
    <div className="flex items-end justify-center gap-2" role="img" aria-label={label}>
      {[0, 1, 2].map((i) => (
        <Star
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          className={`star ${i === 1 ? 'size-20 -translate-y-3' : 'size-14'} ${i < n ? 'fill-sun text-sun-dark' : 'fill-[#E3ECF1] text-[#C9D7DF]'}`}
          style={{ animationDelay: `${0.3 + i * 0.25}s` }}
          strokeWidth={1.5}
          aria-hidden
        />
      ))}
    </div>
  );
}

// Санды 0дөн жайлап өстүрүү
export function useCountUp(target, ms = 1100) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [v, setV] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) { setV(target); return undefined; }
    let raf;
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      setV(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduce]);
  return v;
}
