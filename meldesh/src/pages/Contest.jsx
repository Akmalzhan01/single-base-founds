import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Cake, CircleCheck, Lock, Trophy, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { ageRange, contestTone } from '../lib/contest';
import { ErrorBox, FormError, Loading, Pill, Spinner } from '../components/ui';
import StageRoute, { CertificateLink } from '../components/StageRoute';
import NotFound from './NotFound';
import { CountdownPanel } from '../components/Countdown';
import { Coin } from '../components/Coin';
import { burst } from '../lib/motion';
import { fmtShort } from '../lib/format';

export function OverallCard({ c }) {
  const { t, lang } = useI18n();
  const o = c.overall;
  if (!o) return null;
  // Мелдеш бүтө элек: орун жок, чогулган тыйындар гана
  if (!o.rank) {
    return (
      <div className="rise panel flex flex-wrap items-center gap-4 border-felt bg-felt-tint/60 p-4 shadow-[0_5px_0_var(--color-felt-dark)]">
        <span className="grid size-16 flex-none place-items-center rounded-full bg-sun shadow-[0_4px_0_var(--color-sun-dark)]">
          <Coin className="size-10" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-extrabold text-felt-ink">{t('contest.collected')}</p>
          <p className="text-[1.5rem] font-black leading-tight text-pine tnum">{t('coins.n', { n: o.score })}</p>
          {c.rankingOpensAt && (
            <p className="mt-1 flex items-center gap-1.5 text-[15px] font-bold text-muted">
              <Lock className="size-4 flex-none text-saffron-dark" aria-hidden />{t('rating.placeLater', { d: fmtShort(c.rankingOpensAt, lang) })}
            </p>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="rise panel flex flex-wrap items-center gap-4 border-felt bg-felt-tint/60 p-4 shadow-[0_5px_0_var(--color-felt-dark)]">
      <span className="grid size-16 flex-none place-items-center rounded-full bg-sun text-2xl font-black text-pine shadow-[0_4px_0_var(--color-sun-dark)] tnum">
        {o.rank}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-extrabold text-felt-ink">{t('contest.overall')}</p>
        <p className="text-[1.25rem] font-black leading-tight">
          {o.rankAge ? t('contest.overallPlaceAge', { rank: o.rank, g: o.rankAge }) : t('contest.overallPlace', { rank: o.rank })}
        </p>
        <p className="flex items-center gap-1 font-extrabold text-pine tnum"><Coin className="size-5" />{t('coins.n', { n: o.score })}</p>
      </div>
      {c.finished && c.certificates && (
        <CertificateLink href={`/api/meldesh/contests/${c._id}/certificate?lang=${lang}`} winner={o.rank <= 3} overall />
      )}
    </div>
  );
}

export default function Contest() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const navigate = useNavigate();
  const { data: c, error, loading, reload, setData } = useLoad(
    () => api(`/contests/${id}`, { lang }).then((r) => r.data),
    [id, lang, me?._id]
  );
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const [joinCode, setJoinCode] = useState('');

  const join = async () => {
    if (!me) {
      navigate(`${to('/register')}?next=${encodeURIComponent(`${to(`/c/${id}`)}?join=1`)}`);
      return;
    }
    setJoining(true);
    setJoinError('');
    setJoinCode('');
    try {
      const r = await api(`/contests/${id}/join`, { method: 'POST', lang });
      setData(r.data);
      setTimeout(() => burst('#joined', { count: 18, spread: 120 }), 60);
    } catch (err) {
      setJoinError(errText(err));
      setJoinCode(err.code || err.message || '');
    } finally {
      setJoining(false);
    }
  };

  // Катталуудан кайтып келгенде мелдешке өзү кошулат (балага бир кадам аз)
  const autoJoined = useRef(false);
  useEffect(() => {
    if (params.get('join') && me && c && !c.registered && c.registrationOpen && !autoJoined.current) {
      autoJoined.current = true;
      setParams({}, { replace: true });
      join();
    }
  }, [params, me, c]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error?.status === 404) return <NotFound />;
  if (loading && !c) return <Loading />;
  if (error && !c) return <div className="wrap py-10"><ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} /></div>;

  const st = contestTone(c);

  return (
    <article className="wrap pt-5">
      <Link to={to('/')} className="inline-flex min-h-10 items-center gap-1.5 font-extrabold text-sky-dark no-underline hover:text-ink">
        <ArrowLeft className="size-5" aria-hidden />{t('contest.back')}
      </Link>

      {c.image && <img src={c.image} alt="" className="rise mt-3 aspect-[2/1] w-full rounded-[24px] object-cover" />}

      <header className="mt-4">
        <Pill tone={st.tone}>{t(st.key)}</Pill>
        <h1 className="rise mt-3 text-[2.3rem] sm:text-[2.8rem]">{c.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-bold text-muted">
          <span className="flex items-center gap-1.5"><Users className="size-5 text-felt" aria-hidden />{t('contest.participants', { n: c.participants })}</span>
          {ageRange(c, t) && <span className="flex items-center gap-1.5"><Cake className="size-5 text-saffron-dark" aria-hidden />{ageRange(c, t)}</span>}
        </p>
        {c.description && <div className="mt-4 whitespace-pre-line text-[1.1rem] leading-relaxed">{c.description}</div>}
      </header>

      <div className="mt-6 grid gap-4">
        <CountdownPanel times={c.stages} onChange={() => reload({ silent: true })} />
        <OverallCard c={c} />
        {c.registered ? (
          <p id="joined" className="flex items-center gap-2 rounded-[20px] bg-felt-tint px-4 py-3 font-extrabold text-felt-ink">
            <CircleCheck className="size-6 flex-none" aria-hidden />{t('contest.joined')}
          </p>
        ) : c.registrationOpen ? (
          <button type="button" className="btn btn-primary w-full text-[1.15rem]" onClick={join} disabled={joining}>
            {joining && <Spinner />}
            {me ? t('contest.join') : t('contest.signupToJoin')}
          </button>
        ) : (
          <p className="rounded-[20px] border-2 border-line bg-white px-4 py-3 font-bold text-muted">{t('contest.closed')}</p>
        )}
        <FormError text={joinError} />
        {joinCode === 'birthdate_required' && (
          <Link to={to('/cabinet#profile')} className="btn btn-sun w-full">{t('contest.fillBirthDate')}</Link>
        )}
        <Link to={to(`/c/${id}/rating`)} className="btn btn-ghost w-full">
          <Trophy className="size-5 text-saffron-dark" aria-hidden />{t('contest.rating')}
        </Link>
      </div>

      <section className="mt-10">
        <h2 className="text-[1.9rem]">{t('contest.route')}</h2>
        <p className="mt-1 font-bold text-muted">{t('contest.routeLead')}</p>
        <div className="mt-2">
          {c.stages.length
            ? <StageRoute stages={c.stages} groupByAge={c.groupByAge} certificates={c.certificates} contest={c} />
            : <p className="mt-4 text-muted">{t('contest.noStages')}</p>}
        </div>
      </section>
    </article>
  );
}
