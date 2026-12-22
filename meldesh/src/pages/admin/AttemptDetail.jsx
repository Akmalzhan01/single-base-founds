import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtClock, fmtDateTime, fmtPhone } from '../../lib/format';
import { Coin } from '../../components/Coin';
import { ErrorBox, Loading, Spinner } from '../../components/ui';
import { PageHead, Stat, errMsg } from './adminUi';

const LETTERS = 'АБВГДЕЖЗИК';

// Бир суроо: баланын жообу (жашыл — туура, кызыл — ката), туура жооп жана качан жооп берди
function QuestionRow({ q }) {
  if (q.missing) return <li className="panel p-4 text-sm text-muted">{q.n}. Бул суроо этаптан өчүрүлгөн.</li>;
  const answered = Boolean(q.chosen);
  return (
    <li className={`panel overflow-hidden border-l-4 ${q.right ? 'border-l-felt' : answered ? 'border-l-danger' : 'border-l-line'}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 pt-3">
        <p className="min-w-0 flex-1 font-medium"><span className="text-muted tnum">{q.n}.</span> {q.text || q.textUz}</p>
        <span className={`inline-flex items-center gap-1 text-sm font-semibold tnum ${q.right ? 'text-felt-ink' : 'text-muted'}`}>
          +{q.earned}<Coin className="size-4" /><span className="font-normal text-muted">/ {q.points}</span>
        </span>
      </div>
      {q.image && <img src={q.image} alt="" className="mx-4 mt-2 max-h-40 rounded-lg border border-line object-contain" />}
      <ul className="grid gap-1.5 px-4 pt-2.5 pb-3 sm:grid-cols-2">
        {q.options.map((o, i) => {
          const mine = q.chosen === String(o._id);
          const tone = o.correct ? 'border-felt bg-felt-tint' : mine ? 'border-danger bg-danger-tint' : 'border-line';
          return (
            <li key={o._id} className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${tone}`}>
              <span className="font-semibold text-muted">{LETTERS[i]}</span>
              <span className="min-w-0 flex-1">{o.text || o.textUz}</span>
              {mine && (o.correct
                ? <Check className="size-4 flex-none text-felt-ink" strokeWidth={3} aria-label="Баланын жообу, туура" />
                : <X className="size-4 flex-none text-danger" strokeWidth={3} aria-label="Баланын жообу, ката" />)}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line bg-wool px-4 py-1.5 text-xs text-muted">
        {!answered
          ? (q.seconds ? `Жооп берген жок: ${q.seconds} сек убактысы бүттү` : 'Жооп берген жок')
          : q.atMs !== null
            ? <>Тест башталгандан <span className="font-semibold text-ink tnum">{fmtClock(q.atMs)}</span> кийин жооп берди{q.gapMs !== null ? <>, бул суроого болжол менен <span className="font-semibold text-ink tnum">{fmtClock(q.gapMs)}</span></> : null}{q.seconds ? ` (берилген ${q.seconds} сек)` : ''}</>
            : 'Жооп берилген (убактысы жазылган эмес)'}
      </p>
    </li>
  );
}

export default function AttemptDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useLoad(() => adminApi(`/attempts/${id}`).then((r) => r.data), [id]);
  const [busy, setBusy] = useState(false);
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  const p = data.participant;
  const done = data.status === 'finished';
  const answered = data.questions.filter((q) => q.chosen).length;

  // Ар бир суроого кеткен убакыт (болжол менен): жооптордун убакыт ирети боюнча мурунку жооптон бери
  const timed = data.questions.filter((q) => q.atMs !== null && q.atMs !== undefined).sort((a, b) => a.atMs - b.atMs);
  const gap = new Map(timed.map((q, i) => [q.n, q.atMs - (i ? timed[i - 1].atMs : 0)]));
  const questions = data.questions.map((q) => ({ ...q, gapMs: gap.has(q.n) ? gap.get(q.n) : null }));
  const slowest = timed.length ? Math.max(...gap.values()) : null;

  const remove = async () => {
    if (!window.confirm(`${p?.name} бул этапты кайра тапшырсын деп аракети өчүрүлсүнбү? Жооптору жана ушул этаптын тыйыны өчөт.`)) return;
    setBusy(true);
    try {
      await adminApi(`/attempts/${data._id}`, { method: 'DELETE' });
      navigate(p ? `/admin/participants/${p._id}` : '/admin/participants', { replace: true });
    } catch (err) {
      window.alert(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <>
      <PageHead
        title={`${data.stage.order}-этап: ${data.stage.title}`}
        back={p ? `/admin/participants/${p._id}` : '/admin/participants'}
        backLabel={p ? p.name : 'Катышуучулар'}
      >
        <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>{busy && <Spinner />}Кайра тапшырууга уруксат</button>
      </PageHead>
      <p className="-mt-3 mb-6 text-sm text-muted">
        {p && <><span className="font-medium text-ink">{p.name}</span>, <span className="tnum">{fmtPhone(p.phone)}</span>{data.age ? `, ${data.age} жаш` : ''}. </>}
        <Link to={`/admin/contests/${data.contest._id}`}>{data.contest.title}</Link>
      </p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Тыйын" value={done ? data.score : '—'} sub={`максимум ${data.maxScore}`} />
        <Stat label="Туура жооп" value={done ? `${data.correctCount}/${data.questions.length}` : `${answered}/${data.questions.length}`} sub={done ? undefined : 'азыр тапшырып жатат'} />
        <Stat label="Орун" value={data.rank ? `${data.rank}` : '—'} sub={data.rankAge ? `${data.rankAge} жаштагылардын ичинде` : undefined} />
        <Stat label="Кеткен убакыт" value={done ? fmtClock(data.durationMs) : '—'} sub={`ар суроого ${data.stage.secondsPerQuestion || 30} сек`} />
        <Stat label="Башталды" value={fmtDateTime(data.startedAt).split(', ').pop()} sub={fmtDateTime(data.startedAt)} />
        <Stat label="Бүттү" value={data.finishedAt ? fmtDateTime(data.finishedAt).split(', ').pop() : '—'} sub={data.finishedAt ? fmtDateTime(data.finishedAt) : `мөөнөтү: ${fmtDateTime(data.deadline)}`} />
      </div>
      {slowest !== null && (
        <p className="mt-3 text-sm text-muted">
          Эң көп убакыт кеткен суроо: <span className="font-semibold text-ink tnum">{fmtClock(slowest)}</span>. Суроолор баланын көргөн тартибинде.
        </p>
      )}

      <ol className="mt-6 grid gap-3">
        {questions.map((q) => <QuestionRow key={q.n} q={q} />)}
      </ol>
    </>
  );
}
