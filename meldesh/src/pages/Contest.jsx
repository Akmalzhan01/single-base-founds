import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CircleCheck, Trophy, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { useAuth } from '../lib/auth';
import { useLoad } from '../lib/useLoad';
import { contestTone } from '../lib/contest';
import { ErrorBox, FormError, Loading, Pill, Spinner } from '../components/ui';
import StageRoute from '../components/StageRoute';
import NotFound from './NotFound';

export default function Contest() {
  const { id } = useParams();
  const { t, to, lang, errText } = useI18n();
  const { me } = useAuth();
  const navigate = useNavigate();
  const { data: c, error, loading, reload, setData } = useLoad(
    () => api(`/contests/${id}`, { lang }).then((r) => r.data),
    [id, lang, me?._id]
  );
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');

  if (error?.status === 404) return <NotFound />;
  if (loading && !c) return <Loading />;
  if (error && !c) return <div className="wrap py-10"><ErrorBox text={errText(error)} onRetry={reload} retryLabel={t('common.retry')} /></div>;

  const st = contestTone(c);
  const join = async () => {
    if (!me) {
      navigate(`${to('/register')}?next=${encodeURIComponent(to(`/c/${id}`))}`);
      return;
    }
    setJoining(true);
    setJoinError('');
    try {
      const r = await api(`/contests/${id}/join`, { method: 'POST', lang });
      setData(r.data);
    } catch (err) {
      setJoinError(errText(err));
    } finally {
      setJoining(false);
    }
  };

  return (
    <article className="wrap pt-6">
      <Link to={to('/')} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted no-underline hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden />{t('contest.back')}
      </Link>

      {c.image && <img src={c.image} alt="" className="mt-3 aspect-[2/1] w-full rounded-2xl object-cover" />}

      <header className="mt-4">
        <Pill tone={st.tone}>{t(st.key)}</Pill>
        <h1 className="mt-3 text-[2.1rem] leading-[1.1] sm:text-[2.6rem]">{c.title}</h1>
        <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
          <Users className="size-4" aria-hidden />{t('contest.participants', { n: c.participants })}
        </p>
        {c.description && <div className="mt-4 whitespace-pre-line text-[17px] leading-relaxed">{c.description}</div>}
      </header>

      <div className="mt-6 grid gap-3">
        {c.registered ? (
          <p className="flex items-center gap-2 rounded-2xl bg-felt-tint px-4 py-3 font-medium text-felt-ink">
            <CircleCheck className="size-5 flex-none" aria-hidden />{t('contest.joined')}
          </p>
        ) : c.registrationOpen ? (
          <button type="button" className="btn btn-primary w-full text-[17px]" onClick={join} disabled={joining}>
            {joining && <Spinner />}
            {me ? t('contest.join') : t('contest.signupToJoin')}
          </button>
        ) : (
          <p className="rounded-2xl border border-line bg-white px-4 py-3 text-muted">{t('contest.closed')}</p>
        )}
        <FormError text={joinError} />
        <Link to={to(`/c/${id}/rating`)} className="btn btn-ghost w-full">
          <Trophy className="size-5 text-saffron-dark" aria-hidden />{t('contest.rating')}
        </Link>
      </div>

      <section className="mt-10">
        <h2 className="mb-5 text-2xl">{t('contest.route')}</h2>
        {c.stages.length ? <StageRoute stages={c.stages} /> : <p className="text-muted">{t('contest.noStages')}</p>}
      </section>
    </article>
  );
}
