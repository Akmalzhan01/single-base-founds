import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
import Mascot from '../components/Mascot';

// Адашып калган төө: тегерегин карап, жолду издейт
export default function NotFound() {
  const { t, to } = useI18n();
  return (
    <div className="wrap py-12 text-center">
      <div className="flex justify-center"><Mascot className="w-32" mood="lost" bubble={t('mascot.lost')} /></div>
      <h1 className="lost-404 mt-4 font-display text-[4.5rem] leading-none font-black text-sky" aria-label="404">
        <span>4</span><span>0</span><span>4</span>
      </h1>
      <p className="mt-3 font-bold text-muted">{t('common.notFound')}</p>
      <Link to={to('/')} className="btn btn-primary mt-6">{t('common.home')}</Link>
    </div>
  );
}
