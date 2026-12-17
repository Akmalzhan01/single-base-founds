import { lazy, Suspense, useCallback, useState } from 'react';
import { Star } from 'lucide-react';
import { reduced } from '../lib/motion';
import { useI18n } from '../lib/i18n';

// Three.js өзүнчө жүктөлөт — башка беттерди оорлотпойт
const Hero3D = lazy(() => import('./Hero3D'));

// WebGL барбы (эски телефондордо жок болушу мүмкүн)
function canGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// Башкы беттин пейзажы: Ала-Тоо, күн, булуттар, боз үй жана адырдан өтүп бараткан кербен
function CamelG({ x, blanket }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <g className="leg leg-b"><rect x="29" y="50" width="6" height="28" rx="3" fill="#B98042" /></g>
      <g className="leg"><rect x="63" y="50" width="6" height="28" rx="3" fill="#B98042" /></g>
      <g className="bob">
        <path d="M20 44c-5 3-6 9-4 14" fill="none" stroke="#C48F4C" strokeWidth="3" strokeLinecap="round" />
        <path d="M67 46c9-2 12-10 12-20" fill="none" stroke="#E2B26E" strokeWidth="11" strokeLinecap="round" />
        <ellipse cx="85" cy="23" rx="11" ry="7" fill="#E2B26E" />
        <ellipse cx="80" cy="16" rx="2.4" ry="3.6" fill="#C48F4C" transform="rotate(-20 80 16)" />
        <circle cx="87" cy="21" r="1.8" fill="#173326" />
        <ellipse cx="46" cy="46" rx="27" ry="12" fill="#E2B26E" />
        <path d="M30 42c1-13 8-20 15-20s13 7 15 20z" fill="#E2B26E" />
        <path d="M31 40c2-9 8-14 14-14s12 5 14 14l-2 8H33z" fill={blanket} />
        <path d="M33 48h24" stroke="#F6B92B" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g className="leg"><rect x="36" y="50" width="6" height="28" rx="3" fill="#D29E5B" /></g>
      <g className="leg leg-b"><rect x="70" y="50" width="6" height="28" rx="3" fill="#D29E5B" /></g>
    </g>
  );
}

function Cloud({ className, y, s = 1 }) {
  return (
    <g className={`cloud ${className}`}>
      <g transform={`translate(0 ${y}) scale(${s})`} fill="#fff" opacity=".95">
        <ellipse cx="30" cy="14" rx="22" ry="12" />
        <ellipse cx="52" cy="10" rx="18" ry="13" />
        <ellipse cx="68" cy="16" rx="16" ry="10" />
        <rect x="12" y="14" width="70" height="12" rx="6" />
      </g>
    </g>
  );
}

// WebGL бар болсо — 3D дүйнө жана кичинекей оюн; жок болсо (же кыймыл азайтылса) — жөнөкөй сүрөт
export default function Scene() {
  const { t } = useI18n();
  const [gl, setGl] = useState(() => typeof window !== 'undefined' && !reduced() && canGL());
  const [ready, setReady] = useState(false);
  const [stars, setStars] = useState(0);
  const [won, setWon] = useState(false);
  const fail = useCallback(() => setGl(false), []);
  const onReady = useCallback(() => setReady(true), []);

  if (gl) {
    return (
      <div className="scene scene-3d" aria-hidden="true">
        <Suspense fallback={null}>
          <Hero3D onFail={fail} onReady={onReady} onStars={setStars} onWin={setWon} />
        </Suspense>
        {ready && (
          <div className={`scene-hud ${won ? 'scene-hud-win' : ''}`}>
            <span className="flex gap-0.5">
              {[0, 1, 2].map((i) => (
                <Star key={i} className={`size-5 ${i < stars ? 'hud-star-on' : 'text-line'}`} fill={i < stars ? '#FFC83D' : 'none'} strokeWidth={2.5} />
              ))}
            </span>
            <span>{t(won ? 'scene.win' : 'scene.hint')}</span>
          </div>
        )}
        <div className="oimo" />
      </div>
    );
  }

  return (
    <div className="scene" aria-hidden="true">
      <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice">
        {/* күн */}
        <g className="sun-rays" stroke="#F6B92B" strokeWidth="4" strokeLinecap="round" opacity=".7">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return <line key={i} x1={340 + Math.cos(a) * 30} y1={46 + Math.sin(a) * 30} x2={340 + Math.cos(a) * 40} y2={46 + Math.sin(a) * 40} />;
          })}
        </g>
        <circle cx="340" cy="46" r="22" fill="#F6B92B" />

        <Cloud className="cloud-1" y={22} s={0.8} />
        <Cloud className="cloud-2" y={52} s={0.6} />
        <Cloud className="cloud-3" y={8} s={0.5} />

        {/* Ала-Тоо */}
        <path d="M-10 140 L50 70 L85 105 L130 52 L180 112 L225 74 L270 118 L320 66 L410 140 Z" fill="#8FB7D4" />
        <path d="M50 70 L36 86 L46 84 L52 90 L60 81 L66 84 Z M130 52 L114 72 L126 68 L134 76 L142 66 L150 72 Z M225 74 L212 89 L222 87 L229 93 L235 86 Z M320 66 L302 86 L314 82 L322 90 L330 81 L340 86 Z" fill="#fff" />
        {/* адырлар */}
        <path d="M-10 150 C60 118 120 124 190 138 S330 120 410 132 V200 H-10 Z" fill="#5CC27F" />
        <path d="M-10 172 C80 150 170 152 250 162 S360 156 410 160 V200 H-10 Z" fill="#00A651" />

        {/* боз үй */}
        <g transform="translate(300 118)">
          <path d="M0 30 V16 C0 4 14 0 22 0 C30 0 44 4 44 16 V30 Z" fill="#FFFDF5" />
          <path d="M0 17 H44" stroke="#E2465A" strokeWidth="3" />
          <path d="M3 22 H41" stroke="#F6B92B" strokeWidth="2" strokeDasharray="4 3" />
          <rect x="17" y="18" width="10" height="12" rx="2" fill="#B5462F" />
          <circle cx="22" cy="1" r="3" fill="#C48F4C" />
        </g>

        {/* кербен */}
        <g className="caravan">
          <g transform="translate(0 112) scale(.55)">
            <CamelG x={0} blanket="#E2465A" />
            <CamelG x={92} blanket="#2F8FD8" />
            <CamelG x={184} blanket="#009746" />
            <path d="M84 40 C88 46 92 46 96 42 M176 40 C180 46 184 46 188 42" fill="none" stroke="#8A5A2B" strokeWidth="2" />
          </g>
        </g>
      </svg>
      <div className="oimo" />
    </div>
  );
}
