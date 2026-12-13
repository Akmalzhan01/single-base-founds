import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';

export default function NotFound() {
  const { t, to } = useI18n();
  return (
    <div className="wrap py-20 text-center">
      <h1 className="text-3xl">404</h1>
      <p className="mt-2 text-muted">{t('common.notFound')}</p>
      <Link to={to('/')} className="btn btn-primary mt-6">{t('common.home')}</Link>
    </div>
  );
}
