import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';

// Мелдештин тыйыны: алтын тегерек, ичинде жылдыз (баалар упай эмес — тыйын чогултат)
export function Coin({ className = 'size-6' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="25.5" r="21" fill="#D08F0B" />
      <circle cx="24" cy="23" r="21" fill="#FFC83D" />
      <circle cx="24" cy="23" r="15.5" fill="none" stroke="#F6B92B" strokeWidth="3" />
      <path d="M24 12.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L24 28.6l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="#fff" stroke="#E5A214" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M11 17a14 14 0 0 1 9-8" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" opacity=".7" />
    </svg>
  );
}

// Баштын оң жагындагы тыйын саны — кабинеттеги тыйын бөлүмүнө алып барат
export function CoinChip() {
  const { me } = useAuth();
  const { t, to } = useI18n();
  if (!me) return null;
  return (
    <Link
      to={`${to('/cabinet')}#coins`}
      aria-label={t('coins.n', { n: me.coins || 0 })}
      className="coin-chip flex min-h-10 items-center gap-1.5 rounded-full border-2 border-sun bg-sun-tint py-1 pr-3 pl-1 text-[16px] font-black text-pine no-underline tnum"
    >
      <Coin className="size-7" />
      <span key={me.coins || 0} className="coin-bump">{me.coins || 0}</span>
    </Link>
  );
}
