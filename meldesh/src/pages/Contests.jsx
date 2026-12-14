import { useI18n } from '../lib/i18n';
import { ContestList } from './Home';

// Пастки менюдагы «Мелдештер» — бардык мелдештердин тизмеси
export default function Contests() {
  const { t } = useI18n();
  return (
    <>
      <div className="wrap pt-8 pb-5">
        <h1 className="rise text-[2.3rem]">{t('nav.contests')}</h1>
      </div>
      <ContestList heading={false} />
    </>
  );
}
