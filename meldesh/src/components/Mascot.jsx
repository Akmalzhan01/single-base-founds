import { useEffect, useRef } from 'react';
import { burst, gsap, reduced, useGSAP } from '../lib/motion';

// Кербендин төөсү — калпакчан маскот. GSAP менен "тирүү":
//   mood: idle | look | shy (сырсөз — көзүн жумат) | peek (сырсөз көрүнүп калды) |
//         think (күтүү) | sad (ката) | happy (ийгилик) | nod (баш ийкөө) | lost (404)
//   look: -1..1 — көзү кайда карайт (жазып жаткан тексттин узундугу боюнча)
//   beat: ар бир окуяда (ката, ийгилик) бир көбөйөт — ошондо кыймыл кайталанат
const SHUT = { shy: [1, 1], peek: [1, 0.45], happy: [0.3, 0.3] };
const BLUSH = { shy: 0.9, peek: 0.9, happy: 0.75 };
const MOUTH = { happy: 'grin', sad: 'o', think: 'flat', lost: 'o', peek: 'o' };

export default function Mascot({ mood = 'idle', look = 0, beat = 0, className = 'w-36', bubble, side = 'right', lift = 'mb-16' }) {
  const root = useRef(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;

  // Туруктуу "жашоо": дем алуу, кулак кыймылы, көз ирмөө
  useGSAP(() => {
    gsap.set('.m-lid', { scaleY: 0, transformOrigin: '50% 0%' });
    if (reduced()) return undefined;
    gsap.to('.m-bodyfloat', { y: -2.5, duration: 1.7, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    const ears = gsap.timeline({ repeat: -1, repeatDelay: 3.4, delay: 1.5 });
    ears.to('.m-ear-l', { rotation: -14, svgOrigin: '46 70', duration: 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut' })
      .to('.m-ear-r', { rotation: 14, svgOrigin: '114 70', duration: 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut' }, '<0.1');
    let call;
    const blink = () => {
      if (!['shy', 'peek', 'happy'].includes(moodRef.current)) {
        gsap.to('.m-lid', { scaleY: 1, transformOrigin: '50% 0%', duration: 0.07, yoyo: true, repeat: 1, ease: 'none' });
      }
      call = gsap.delayedCall(2.4 + Math.random() * 2.8, blink);
    };
    call = gsap.delayedCall(1.8, blink);
    return () => call?.kill();
  }, { scope: root });

  // Маанай алмашты: көз кабак, бет, ооз, каш
  useGSAP(() => {
    const d = reduced() ? 0 : 0.28;
    const [l, r] = SHUT[mood] || [0, 0];
    gsap.to('.m-lid-l', { scaleY: l, transformOrigin: '50% 0%', duration: d, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('.m-lid-r', { scaleY: r, transformOrigin: '50% 0%', duration: d, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('.m-blush', { opacity: BLUSH[mood] ?? 0.4, duration: d });
    const mouth = MOUTH[mood] || 'smile';
    gsap.to('.m-mouth', { opacity: 0, duration: d / 2 });
    gsap.to(`.m-${mouth}`, { opacity: 1, duration: d / 2, delay: d / 2 });
    const sad = mood === 'sad' || mood === 'lost';
    gsap.to('.m-brow-l', { rotation: sad ? 14 : 0, y: mood === 'happy' ? -3 : mood === 'think' ? -4 : 0, svgOrigin: '63 56', duration: d });
    gsap.to('.m-brow-r', { rotation: sad ? -14 : 0, y: mood === 'happy' ? -3 : 0, svgOrigin: '97 56', duration: d });
    gsap.to('.m-head', { y: mood === 'shy' ? 5 : 0, rotation: mood === 'think' ? 7 : 0, svgOrigin: '80 128', duration: d * 1.4, ease: 'back.out(2)' });
    if (mood === 'think') gsap.to('.m-pupil', { x: 3, y: -4, duration: d });
    if (mood === 'shy' || mood === 'peek') gsap.to('.m-pupil', { x: mood === 'peek' ? 4 : 0, y: 2, duration: d });
  }, { scope: root, dependencies: [mood] });

  // Көз жазылып жаткан текстти ээрчийт
  useGSAP(() => {
    if (!['look', 'idle', 'nod'].includes(mood)) return;
    const d = reduced() ? 0 : 0.25;
    gsap.to('.m-pupil', { x: look * 4.5, y: mood === 'look' ? 2.5 : 0, duration: d, ease: 'power2.out', overwrite: 'auto' });
    gsap.to('.m-head', { rotation: look * 5, svgOrigin: '80 128', duration: d * 1.6, ease: 'power2.out', overwrite: 'auto' });
  }, { scope: root, dependencies: [look, mood] });

  // Окуялар: ката — башын чайкайт, ийгилик — секирет, 404 — тегерегин карайт
  useEffect(() => {
    if (reduced() || !root.current) return undefined;
    const q = gsap.utils.selector(root);
    const tls = [];
    if (mood === 'sad' && beat) {
      tls.push(gsap.timeline()
        .to(q('.m-head'), { keyframes: { rotation: [-12, 11, -8, 6, -3, 0] }, svgOrigin: '80 128', duration: 0.6, ease: 'power1.out' })
        .fromTo(q('.m-sweat'), { opacity: 1, y: -4 }, { y: 16, opacity: 0, duration: 0.9, ease: 'power1.in' }, 0.1));
    }
    if (mood === 'happy' && beat) {
      tls.push(gsap.timeline()
        .to(q('.m-all'), { y: -26, duration: 0.24, ease: 'power2.out', yoyo: true, repeat: 3 })
        .to(q('.m-hat'), { y: -12, rotation: -10, svgOrigin: '80 50', duration: 0.2, yoyo: true, repeat: 3, ease: 'power2.out' }, 0.06));
      burst(root.current, { count: 16, spread: 110 });
    }
    if (mood === 'nod' && beat) {
      tls.push(gsap.timeline().to(q('.m-head'), { keyframes: { y: [0, 6, 0, 4, 0] }, duration: 0.6, ease: 'sine.inOut' }));
    }
    if (mood === 'lost') {
      tls.push(gsap.timeline({ repeat: -1, repeatDelay: 0.8 })
        .to(q('.m-pupil'), { x: -5, duration: 0.4, ease: 'power2.inOut' })
        .to(q('.m-head'), { rotation: -8, svgOrigin: '80 128', duration: 0.6, ease: 'sine.inOut' }, '<')
        .to(q('.m-pupil'), { x: 5, duration: 0.5, ease: 'power2.inOut' }, '+=0.7')
        .to(q('.m-head'), { rotation: 8, svgOrigin: '80 128', duration: 0.7, ease: 'sine.inOut' }, '<'));
    }
    return () => tls.forEach((t) => t.kill());
  }, [mood, beat]);

  // Сүйлөө булуту — текст алмашканда "секирип" чыгат
  const bubbleRef = useRef(null);
  useGSAP(() => {
    if (!bubble || reduced() || !bubbleRef.current) return;
    gsap.fromTo(bubbleRef.current, { scale: 0.6, opacity: 0, rotation: -4 }, { scale: 1, opacity: 1, rotation: 0, duration: 0.45, ease: 'back.out(2.4)', transformOrigin: '0% 100%' });
  }, { dependencies: [bubble] });

  return (
    <div className={`flex items-end gap-1 ${side === 'left' ? 'flex-row-reverse' : ''}`}>
      <svg ref={root} className={`flex-none overflow-visible ${className}`} viewBox="0 0 160 170" aria-hidden>
        <defs>
          <clipPath id="m-eye-l"><circle cx="63" cy="76" r="12" /></clipPath>
          <clipPath id="m-eye-r"><circle cx="97" cy="76" r="12" /></clipPath>
        </defs>
        <g className="m-all">
          <g className="m-bodyfloat">
            {/* моюн жана шырдак жоолук */}
            <path d="M58 170c2-28 4-42 9-54h26c5 12 7 26 9 54z" fill="#D9A862" />
            <path d="M57 128q23 13 46 0l2 13q-25 14-50 0z" fill="#009746" />
            <path d="M60 136q20 10 40 0" fill="none" stroke="#F6B92B" strokeWidth="2.4" strokeDasharray="5 4" strokeLinecap="round" />
            <g className="m-head">
              {/* кулактар */}
              <g className="m-ear-l"><ellipse cx="42" cy="62" rx="8" ry="13" transform="rotate(-38 42 62)" fill="#E2B26E" /><ellipse cx="43" cy="63" rx="4" ry="8" transform="rotate(-38 43 63)" fill="#C48F4C" /></g>
              <g className="m-ear-r"><ellipse cx="118" cy="62" rx="8" ry="13" transform="rotate(38 118 62)" fill="#E2B26E" /><ellipse cx="117" cy="63" rx="4" ry="8" transform="rotate(38 117 63)" fill="#C48F4C" /></g>
              {/* баш жана тумшук */}
              <ellipse cx="80" cy="82" rx="42" ry="37" fill="#E2B26E" />
              <ellipse cx="80" cy="106" rx="31" ry="21" fill="#F0CD93" />
              <ellipse className="m-blush" cx="49" cy="95" rx="7.5" ry="4.5" fill="#F59AA5" opacity=".4" />
              <ellipse className="m-blush" cx="111" cy="95" rx="7.5" ry="4.5" fill="#F59AA5" opacity=".4" />
              <path d="M70 101q3-3.5 6 0M84 101q3-3.5 6 0" fill="none" stroke="#9C6B33" strokeWidth="2.4" strokeLinecap="round" />
              {/* ооз: жылмаюу / кубаныч / "о" / түз */}
              <path className="m-mouth m-smile" d="M69 112q11 10 22 0" fill="none" stroke="#7A4A1E" strokeWidth="3" strokeLinecap="round" />
              <path className="m-mouth m-grin" d="M67 110q13 17 26 0z" fill="#7A4A1E" stroke="#7A4A1E" strokeWidth="2" strokeLinejoin="round" opacity="0" />
              <ellipse className="m-mouth m-o" cx="80" cy="115" rx="4.5" ry="5.5" fill="#7A4A1E" opacity="0" />
              <path className="m-mouth m-flat" d="M72 115q8-2 16 0" fill="none" stroke="#7A4A1E" strokeWidth="3" strokeLinecap="round" opacity="0" />
              {/* көздөр */}
              <circle cx="63" cy="76" r="12" fill="#fff" />
              <circle cx="97" cy="76" r="12" fill="#fff" />
              <g className="m-pupil"><circle cx="64" cy="77" r="6.2" fill="#173326" /><circle cx="62" cy="74.5" r="2.1" fill="#fff" /></g>
              <g className="m-pupil"><circle cx="96" cy="77" r="6.2" fill="#173326" /><circle cx="94" cy="74.5" r="2.1" fill="#fff" /></g>
              <g clipPath="url(#m-eye-l)"><rect className="m-lid m-lid-l" x="50" y="63" width="26" height="26" fill="#D9A862" /></g>
              <g clipPath="url(#m-eye-r)"><rect className="m-lid m-lid-r" x="84" y="63" width="26" height="26" fill="#D9A862" /></g>
              <path className="m-brow-l" d="M54 58q9-5 18-1" fill="none" stroke="#9C6B33" strokeWidth="3.2" strokeLinecap="round" />
              <path className="m-brow-r" d="M88 57q9-4 18 1" fill="none" stroke="#9C6B33" strokeWidth="3.2" strokeLinecap="round" />
              <path className="m-sweat" d="M121 62c-4 6-4 10 0 10s4-4 0-10z" fill="#8BD3F7" opacity="0" />
              {/* ак калпак */}
              <g className="m-hat">
                <path d="M50 52c4-22 16-42 30-44 14 2 26 22 30 44z" fill="#FFFDF5" />
                <path d="M80 12v36" stroke="#E5D6B8" strokeWidth="1.6" />
                <path d="M65 37q7-7 15 0 8-7 15 0" fill="none" stroke="#C48F4C" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M46 59c14-9 54-9 68 0l-2-11c-14-7-50-7-64 0z" fill="#173326" />
                <path d="M49 48c13-6 49-6 62 0" fill="none" stroke="#F6B92B" strokeWidth="1.8" />
                <path d="M80 44v10" stroke="#FFFDF5" strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="80" cy="7" r="3.6" fill="#E2465A" />
              </g>
            </g>
          </g>
        </g>
      </svg>
      {bubble && (
        <p ref={bubbleRef} className={`speech ${lift} max-w-[13rem] rounded-[20px] ${side === 'left' ? 'rounded-br-md' : 'rounded-bl-md'} border-2 border-line bg-white px-3.5 py-2.5 text-[15px] leading-snug font-extrabold text-ink shadow-[0_4px_0_var(--color-line)]`} aria-live="polite">
          {bubble}
        </p>
      )}
    </div>
  );
}
