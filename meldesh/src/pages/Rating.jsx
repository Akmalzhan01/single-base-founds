import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Crown, Lock, Sparkle } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { fmtClock, fmtShort } from '../lib/format';
import { ErrorBox, Loading } from '../components/ui';
import { Coin } from '../components/Coin';
import NotFound from './NotFound';

const PODIUM = { 1: 'bg-sun text-pine shadow-[0_3px_0_var(--color-sun-dark)]', 2: 'bg-[#DCE3E8] text-ink shadow-[0_3px_0_#A9B6BF]', 3: 'bg-[#F0C4A0] text-ink shadow-[0_3px_0_#C98E62]' };

export function Row({ r, showAge, t, i }) {
  return (
    <li
      style={{ animationDelay: `${Math.min(i, 12) * 0.035}s` }}
      className={`rise grid grid-cols-[2.75rem_1fr_auto] items-center gap-3 px-4 py-3 ${r.me ? 'me-glow bg-felt-tint' : ''}`}
    >
      <span className={`relative grid size-10 place-items-center rounded-full text-[16px] font-black tnum ${PODIUM[r.rank] ? `podium ${PODIUM[r.rank]}` : 'text-muted'}`} style={PODIUM[r.rank] ? { animationDelay: `${0.25 + r.rank * 0.12}s` } : undefined}>
        {r.rank === 1 && <Crown className="absolute -top-3.5 size-4 text-saffron-dark" aria-hidden />}
        {r.rank}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-extrabold">{r.name}</span>
        <span className="flex gap-2 text-[13px] font-bold">
          {r.me && <span className="text-felt-ink">{t('rating.you')}</span>}
          {showAge && r.age && <span className="text-muted">{t('age.n', { n: r.age })}</span>}
        </span>
      </span>
      <span className="text-right tnum">
        <span className="flex items-center justify-end gap-1 font-black"><Coin className="size-5" />{r.score}</span>
        {r.durationMs !== undefined && <span className="block text-[13px] font-bold text-muted">{fmtClock(r.durationMs)}</span>}
      </span>
    </li>
  );
}

// ===== Подиум: 1–3-орундар =====
// Ортодо — 1-орун (эң бийик, алтын), солдо — 2 (күмүш), оңдо — 3 (коло)
const PLACE = {
  1: { block: 'h-32 sm:h-36', face: '#F6B92B', top: '#FFD566', edge: '#D08F0B', ink: 'text-pine', ring: '#F6B92B', avatar: 'size-20 sm:size-24 text-2xl sm:text-3xl', delay: 0.45 },
  2: { block: 'h-24 sm:h-28', face: '#C9D4DC', top: '#E4EBF0', edge: '#9DADB9', ink: 'text-ink', ring: '#B7C4CE', avatar: 'size-16 sm:size-20 text-xl sm:text-2xl', delay: 0.25 },
  3: { block: 'h-16 sm:h-20', face: '#E8B48A', top: '#F5CFAE', edge: '#BF8557', ink: 'text-ink', ring: '#E0A77A', avatar: 'size-16 sm:size-20 text-xl sm:text-2xl', delay: 0.05 },
};
const AVATAR = ['#2F8FD8', '#009746', '#E2465A', '#7B5CD6', '#E07A1F'];
const initialsOf = (name) => name.split(/\s+/).map((w) => w[0] || '').join('').slice(0, 2).toUpperCase();

function PodiumSpot({ r, place, t, showAge }) {
  const p = PLACE[place];
  return (
    <div className="flex min-w-0 flex-col items-center">
      {r ? (
        <div className="podium-person flex w-full min-w-0 flex-col items-center px-0.5" style={{ animationDelay: `${p.delay + 0.35}s` }}>
          <div className="relative">
            {place === 1 && (
              <>
                <Crown className="crown-wobble absolute -top-8 left-1/2 size-9 -translate-x-1/2 fill-sun text-sun-dark sm:-top-9 sm:size-10" aria-hidden />
                <Sparkle className="podium-twinkle absolute -left-4 top-1 size-4 fill-sun text-sun" aria-hidden />
                <Sparkle className="podium-twinkle absolute -right-5 top-6 size-5 fill-sun text-sun [animation-delay:.6s]" aria-hidden />
                <Sparkle className="podium-twinkle absolute -left-2 bottom-0 size-3 fill-sun text-sun [animation-delay:1.1s]" aria-hidden />
              </>
            )}
            <span
              className={`grid place-items-center rounded-full font-display font-black text-white ${p.avatar}`}
              style={{ background: AVATAR[(r.name.charCodeAt(0) || 0) % AVATAR.length], boxShadow: `0 0 0 4px #fff, 0 0 0 8px ${p.ring}, 0 6px 14px rgba(12,61,37,.18)` }}
            >
              {initialsOf(r.name)}
            </span>
            {r.me && (
              <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-felt px-2 py-0.5 text-[12px] font-black text-white shadow-[0_2px_0_var(--color-felt-dark)]">{t('rating.you')}</span>
            )}
          </div>
          <p className="mt-4 w-full truncate text-center text-[15px] font-black sm:text-[16px]">{r.name}</p>
          {showAge && r.age && <p className="text-[12.5px] font-bold text-muted">{t('age.n', { n: r.age })}</p>}
          <p className="mt-0.5 flex items-center gap-1 text-[17px] font-black text-pine tnum"><Coin className="size-5" />{r.score}</p>
          {r.durationMs !== undefined && <p className="text-[12.5px] font-bold text-muted tnum">{fmtClock(r.durationMs)}</p>}
        </div>
      ) : <div className="h-10" aria-hidden />}
      <div
        className={`podium-block relative mt-2 grid w-full place-items-start justify-center rounded-t-[18px] pt-3 ${p.block} ${p.ink}`}
        style={{ '--face': p.face, '--top': p.top, '--edge': p.edge, animationDelay: `${p.delay}s`, opacity: r ? 1 : 0.45 }}
      >
        <span className="font-display text-[2.6rem] leading-none font-black tnum sm:text-[3rem]">{r ? r.rank : place}</span>
      </div>
    </div>
  );
}

// rows — рейтингдин алгачкы саптары; алгачкы үчөө подиумга чыгат
export function Podium({ rows, t, showAge }) {
  const top = rows.slice(0, 3);
  if (!top.length) return null;
  return (
    <div className="podium-stage relative overflow-hidden rounded-[28px] bg-gradient-to-b from-sky-tint to-white px-3 pt-14 sm:px-6" aria-label={t('rating.podium')}>
      <div className="podium-rays pointer-events-none absolute left-1/2 top-[-40%] size-[34rem] -translate-x-1/2" aria-hidden />
      <ol className="relative grid grid-cols-3 items-end gap-2 sm:gap-3">
        {[[top[1], 2], [top[0], 1], [top[2], 3]].map(([r, place]) => (
          <li key={place} className="min-w-0"><PodiumSpot r={r} place={place} t={t} showAge={showAge} /></li>
        ))}
      </ol>
      <div className="relative -mx-3 h-3 bg-[#E2D2B0] sm:-mx-6" aria-hidden />
    </div>
  );
}

export function Chips({ items, value, onChange, label }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 py-1" role="tablist" aria-label={label}>
      <div className="flex w-max gap-2">
        {items.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={value === x.id}
            onClick={() => onChange(x.id)}
            className={`min-h-11 rounded-full px-4 text-[15px] font-extrabold transition-colors ${
              value === x.id ? 'bg-pine text-white shadow-[0_3px_0_#052014]' : 'border-2 border-line bg-white text-muted hover:text-ink'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Rating() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const tab = params.get('stage') || 'overall';

  const contest = useLoad(() => api(`/contests/${id}`, { lang }).then((r) => r.data), [id, lang]);
  const c = contest.data;
  // Жаштар өзүнчө болсо — адегенде баланын өз жаш тобу көрсөтүлөт
  const defaultAge = c?.groupByAge && c?.myAge ? String(c.myAge) : 'all';
  const age = params.get('age') || defaultAge;
  const ranking = useLoad(
    () => (c ? api(`/contests/${id}/ranking?stage=${tab}${age !== 'all' ? `&age=${age}` : ''}`).then((r) => r.data) : Promise.resolve(null)),
    [id, tab, age, me?._id, Boolean(c)]
  );

  if (contest.error?.status === 404) return <NotFound />;
  if (!c) return contest.error
    ? <div className="wrap py-10"><ErrorBox text={errText(contest.error)} onRetry={contest.reload} retryLabel={t('common.retry')} /></div>
    : <Loading />;

  const set = (patch) => {
    const next = { stage: tab, age, ...patch };
    const out = {};
    if (next.stage !== 'overall') out.stage = next.stage;
    if (next.age !== defaultAge) out.age = next.age;
    setParams(out, { replace: true });
  };
  const tabs = [{ id: 'overall', label: t('rating.overall') }, ...c.stages.map((s) => ({ id: s._id, label: t('stage.n', { n: s.order }) }))];
  const data = ranking.data;
  const ageSet = new Set([...(data?.ages || []), ...(c.myAge ? [c.myAge] : []), ...(age !== 'all' ? [Number(age)] : [])]);
  const ages = [{ id: 'all', label: t('rating.allAges') }, ...[...ageSet].sort((a, b) => a - b).map((g) => ({ id: String(g), label: t('age.n', { n: g }) }))];
  const meVisible = data?.rows.some((r) => r.me);

  return (
    <div className="wrap pt-5">
      <Link to={to(`/c/${id}`)} className="inline-flex min-h-10 items-center gap-1.5 font-extrabold text-sky-dark no-underline hover:text-ink">
        <ArrowLeft className="size-5" aria-hidden />{c.title}
      </Link>
      <h1 className="rise mt-2 flex items-center gap-2 text-[2.3rem]">
        <Crown className="crown-wobble size-9 text-sun" aria-hidden />{t('contest.rating')}
      </h1>

      {data?.locked ? (
        <section className="rise panel mt-5 p-6 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-sun-tint"><Lock className="size-8 text-saffron-dark" aria-hidden /></span>
          <h2 className="mt-3 text-[1.6rem]">{t('rating.lockedTitle')}</h2>
          {data.opensAt && <p className="mt-2 font-extrabold text-ink tnum">{t('rating.lockedLead', { d: fmtShort(data.opensAt, lang) })}</p>}
          <p className="mx-auto mt-2 max-w-md font-bold text-muted">{t('rating.lockedHint')}</p>
          {c.overall && (
            <p className="mx-auto mt-4 flex w-fit items-center gap-2 rounded-[20px] bg-felt-tint px-4 py-2.5 font-extrabold text-felt-ink tnum">
              <Coin className="size-6" />{t('contest.collected')}: {c.overall.score}
            </p>
          )}
        </section>
      ) : (
      <>
      <div className="mt-4 grid gap-2">
        {tabs.length > 1 && <Chips items={tabs} value={tab} onChange={(v) => set({ stage: v })} label={t('contest.route')} />}
        {ages.length > 2 && <Chips items={ages} value={age} onChange={(v) => set({ age: v })} label={t('rating.ageGroup')} />}
      </div>

      {data?.me && (
        <p className="mt-4 rounded-[20px] bg-felt-tint px-4 py-3 font-extrabold text-felt-ink">
          {t('rating.yourPlace', { rank: data.me.rank, total: data.total })}
        </p>
      )}

      {data && data.rows.length > 0 && (
        <div className="mt-5" key={`p-${tab}-${age}`}><Podium rows={data.rows} t={t} showAge={age === 'all'} /></div>
      )}
      {(!data || !data.rows.length || data.rows.length > 3) && (
      <div className="panel mt-4 overflow-hidden">
        {ranking.loading && !data && <Loading />}
        {ranking.error && <div className="p-4"><ErrorBox text={errText(ranking.error)} onRetry={ranking.reload} retryLabel={t('common.retry')} /></div>}
        {data && !data.rows.length && <p className="p-6 font-bold text-muted">{t('rating.empty')}</p>}
        {data && data.rows.length > 3 && (
          <ol className="divide-y-2 divide-line" key={`${tab}-${age}`}>
            {data.rows.slice(3).map((r, i) => <Row key={`${r.rank}-${r.name}`} r={r} i={i} t={t} showAge={age === 'all'} />)}
          </ol>
        )}
      </div>
      )}
      {data && !meVisible && data.me && (
        <ol className="panel mt-3 overflow-hidden"><Row r={data.me} i={0} t={t} showAge={age === 'all'} /></ol>
      )}
      {data && data.total > data.rows.length && (
        <p className="mt-3 text-center text-sm font-bold text-muted">{t('rating.limited', { n: data.rows.length })}</p>
      )}
      </>
      )}
    </div>
  );
}
