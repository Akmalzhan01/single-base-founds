import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Crown, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { contestTone } from '../lib/contest';
import { ErrorBox, Loading, Pill } from '../components/ui';
import { Coin } from '../components/Coin';
import { Chips, Podium, Row } from './Rating';

// Пастки менюдагы «Рейтинг»: башкысы — бардык мелдештер боюнча тыйын рейтинги,
// астында ар бир мелдештин өз рейтинги
function CoinRating() {
  const { t, errText } = useI18n();
  const { me } = useAuth();
  const [picked, setPicked] = useState(null);
  const myAge = me?.age ? String(me.age) : 'all';
  const age = picked ?? myAge;
  const { data, error, loading, reload } = useLoad(
    () => api(`/ratings/coins${age !== 'all' ? `?age=${age}` : ''}`).then((r) => r.data),
    [age, me?._id]
  );
  const ageSet = new Set([...(data?.ages || []), ...(me?.age ? [me.age] : []), ...(age !== 'all' ? [Number(age)] : [])]);
  const ages = [{ id: 'all', label: t('rating.allAges') }, ...[...ageSet].sort((a, b) => a - b).map((g) => ({ id: String(g), label: t('age.n', { n: g }) }))];
  const rows = (data?.rows || []).map((r) => ({ ...r, score: r.coins }));

  return (
    <section>
      <h1 className="rise flex items-center gap-2 text-[2.3rem]"><Coin className="coin-flip size-10" />{t('coins.rating')}</h1>
      <p className="mt-1 font-bold text-muted">{t('coins.ratingLead')}</p>
      {ages.length > 2 && <div className="mt-4"><Chips items={ages} value={age} onChange={setPicked} label={t('rating.ageGroup')} /></div>}
      {me && data && (
        <p className="mt-4 rounded-[20px] bg-felt-tint px-4 py-3 font-extrabold text-felt-ink">
          {data.me ? t('coins.yourPlace', { rank: data.me.rank, n: data.me.coins }) : t('coins.notYet')}
        </p>
      )}
      {rows.length > 0 && <div className="mt-5" key={`p-${age}`}><Podium rows={rows} t={t} showAge={age === 'all'} /></div>}
      {(!data || !rows.length || rows.length > 3 || data.limited) && (
        <div className="panel mt-4 overflow-hidden">
          {loading && !data && <Loading />}
          {error && <div className="p-4"><ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} /></div>}
          {data && !rows.length && <p className="p-6 font-bold text-muted">{t('rating.empty')}</p>}
          {rows.length > 3 && (
            <ol className="divide-y-2 divide-line">
              {rows.slice(3).map((r, i) => <Row key={r.participant} r={r} i={i} t={t} showAge={age === 'all'} />)}
            </ol>
          )}
          {data?.limited && <p className="border-t-2 border-line px-4 py-3 text-[14px] font-bold text-muted">{t('rating.limited', { n: rows.length })}</p>}
        </div>
      )}
    </section>
  );
}

export default function RatingIndex() {
  const { t, to, lang, errText } = useI18n();
  const { data, error, loading, reload } = useLoad(() => api('/contests', { lang }).then((r) => r.data), [lang]);

  return (
    <div className="wrap pt-8">
      <CoinRating />
      <section className="mt-10">
        <h2 className="flex items-center gap-2 text-[1.7rem]"><Crown className="size-7 text-sun" aria-hidden />{t('coins.contests')}</h2>
        <div className="mt-4 grid gap-3">
          {loading && !data && <Loading />}
          {error && <ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} />}
          {data && !data.length && <p className="panel p-6 text-muted">{t('home.empty')}</p>}
          {data && [...data].sort((x, y) => (contestTone(x).tone === 'done') - (contestTone(y).tone === 'done')).map((c) => {
            const st = contestTone(c);
            return (
              <Link key={c._id} to={to(`/c/${c._id}/rating`)} className="panel flex items-center gap-3 p-4 text-ink no-underline shadow-[0_5px_0_var(--color-line)] transition-transform active:translate-y-0.5">
                <span className="grid size-11 flex-none place-items-center rounded-2xl bg-sun-tint"><Trophy className="size-6 text-saffron-dark" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <Pill tone={st.tone}>{t(st.key)}</Pill>
                  <span className="mt-2 block font-display text-[1.2rem] font-black leading-snug">{c.title}</span>
                </span>
                <ChevronRight className="size-6 flex-none text-sky-dark" aria-hidden />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
