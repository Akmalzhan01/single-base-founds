import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, Cake, ChevronRight, Clock, Phone, Trash2 } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtClock, fmtDate, fmtDateTime, fmtPhone } from '../../lib/format';
import { Coin } from '../../components/Coin';
import { ErrorBox, Loading, Pill } from '../../components/ui';
import { PageHead, PHASE, STATUS, Stat, errMsg } from './adminUi';
import { CoinsModal, EditModal, removeParticipant } from './Participants';

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// Этаптагы абалы: тапшырды / азыр тапшырып жатат / катышкан жок / али ачыла элек
function StageState({ s }) {
  const a = s.attempt;
  if (a?.status === 'finished') return <span className="font-medium text-felt-ink">Тапшырды</span>;
  if (a?.status === 'active') return <span className="font-medium text-saffron-dark">Азыр тапшырып жатат</span>;
  if (s.phase === 'ended') return <span className="text-muted">Катышкан жок</span>;
  if (s.phase === 'open') return <span className="text-muted">Баштай элек</span>;
  return <span className="text-muted">Али ачыла элек</span>;
}

function Place({ rank, rankAge }) {
  if (!rank) return <span className="text-muted">—</span>;
  return (
    <span className={`font-semibold tnum ${rank <= 3 ? 'text-saffron-dark' : ''}`}>
      {rank}-орун{rankAge ? <span className="font-normal text-muted"> ({rankAge} жаш)</span> : null}
    </span>
  );
}

function ContestBlock({ c }) {
  const o = c.overall;
  return (
    <article className="panel overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-wool px-4 py-3">
        <Link to={`/admin/contests/${c._id}`} className="text-lg font-semibold text-ink no-underline hover:text-felt-ink">{c.title}</Link>
        <Pill tone={STATUS[c.status]?.tone}>{STATUS[c.status]?.label}</Pill>
        <span className="ml-auto text-sm text-muted">
          {c.registered ? `Катталды: ${fmtDate(c.joinedAt)}` : 'Катталган эмес'}
          {c.age ? `, жаш тобу: ${c.age}` : ''}
        </span>
      </header>
      {o && (
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-line px-4 py-2.5 text-sm">
          <span>Жалпы: <Place rank={o.rank} rankAge={o.rankAge} /> <span className="text-muted">({o.total} катышуучудан)</span></span>
          <span className="inline-flex items-center gap-1 font-semibold tnum"><Coin className="size-4" />{o.score} <span className="font-normal text-muted">/ {o.maxScore}</span></span>
          <span className="text-muted tnum">{o.stages} этап, {fmtClock(o.durationMs)}</span>
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Этап</th>
              <th className="px-4 py-2 font-medium">Абалы</th>
              <th className="px-4 py-2 font-medium">Тыйын</th>
              <th className="px-4 py-2 font-medium">Туура</th>
              <th className="px-4 py-2 font-medium">Убакыт</th>
              <th className="px-4 py-2 font-medium">Качан</th>
              <th className="px-4 py-2 font-medium">Орун</th>
              <th />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {c.stages.map((s) => {
              const a = s.attempt;
              const done = a?.status === 'finished';
              return (
                <tr key={s._id} className={a ? '' : 'text-muted'}>
                  <td className="min-w-[12rem] px-4 py-2.5">
                    <Link to={`/admin/stages/${s._id}`} className="font-medium text-ink no-underline hover:text-felt-ink">{s.order}. {s.title}</Link>
                    <span className="block text-xs text-muted">{PHASE[s.phase]?.label}{!s.published ? ', жашырылган' : ''}</span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap"><StageState s={s} /></td>
                  <td className="px-4 py-2.5 whitespace-nowrap tnum">
                    {done ? <span className="inline-flex items-center gap-1 font-semibold"><Coin className="size-4" />{a.score}<span className="font-normal text-muted">/{a.maxScore}</span></span> : '—'}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap tnum">
                    {done ? <>{a.correctCount}/{a.total} <span className="text-muted">({pct(a.correctCount, a.total)}%)</span></> : a ? <span className="text-muted">{a.answered}/{a.total} жооп</span> : '—'}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap tnum">
                    {done ? <>{fmtClock(a.durationMs)} <span className="text-muted">/ {s.durationMinutes} мүн</span></> : '—'}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap text-muted tnum">{a ? fmtDateTime(a.startedAt) : '—'}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{done ? <Place rank={a.rank} rankAge={a.rankAge} /> : '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {a && (
                      <Link to={`/admin/attempts/${a._id}`} className="inline-flex items-center gap-0.5 font-medium whitespace-nowrap text-felt-ink no-underline hover:underline">
                        Жооптору<ChevronRight className="size-4" aria-hidden />
                      </Link>
                    )}
                  </td>
                </tr>
              );
            })}
            {!c.stages.length && <tr><td colSpan={8} className="px-4 py-3 text-muted">Этап жок.</td></tr>}
          </tbody>
        </table>
      </div>
    </article>
  );
}

function CoinHistory({ id, version }) {
  const { data, error, reload } = useLoad(() => adminApi(`/participants/${id}/coins`).then((r) => r.data), [id, version]);
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  if (!data.history.length) return <p className="panel p-4 text-muted">Азырынча тыйын жок.</p>;
  return (
    <ul className="panel divide-y divide-line text-sm">
      {data.history.map((x) => (
        <li key={x._id} className="flex items-start gap-3 px-4 py-2.5">
          <span className="min-w-0 flex-1">
            <span className="block font-medium">{x.kind === 'admin' ? (x.note || 'Админ берди') : `${x.contest}: ${x.stage}`}</span>
            <span className="text-muted">{fmtDateTime(x.at)}{x.admin ? `, ${x.admin}` : ''}</span>
          </span>
          <span className={`font-bold tnum ${x.amount < 0 ? 'text-danger' : 'text-felt-ink'}`}>{x.amount > 0 ? '+' : ''}{x.amount}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ParticipantDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, reload } = useLoad(() => adminApi(`/participants/${id}/detail`).then((r) => r.data), [id]);
  const [modal, setModal] = useState(null);
  const [version, setVersion] = useState(0);
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  const p = data.participant;
  const sm = data.summary;
  const saved = () => { reload({ silent: true }); setVersion((v) => v + 1); };

  return (
    <>
      <PageHead title={`${p.firstName} ${p.lastName}`} back="/admin/participants" backLabel="Катышуучулар">
        <button type="button" className="btn btn-ghost" onClick={() => setModal('edit')}>Өзгөртүү</button>
        <button type="button" className="btn btn-primary" onClick={() => setModal('coins')}><Coin className="size-5" />Тыйын берүү</button>
        <button type="button" className="btn btn-danger" onClick={async () => { if (await removeParticipant(p)) navigate('/admin/participants', { replace: true }); }}>
          <Trash2 className="size-4" aria-hidden />Өчүрүү
        </button>
      </PageHead>

      <ul className="-mt-3 mb-6 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted">
        {!p.isActive && <li className="font-semibold text-danger">Бөгөттөлгөн</li>}
        <li className="flex items-center gap-1.5"><Phone className="size-4" aria-hidden /><a href={`tel:+${p.phone}`} className="tnum">{fmtPhone(p.phone)}</a></li>
        <li className="flex items-center gap-1.5"><Cake className="size-4" aria-hidden />{p.birthDate ? `${fmtDate(p.birthDate)} (${p.age} жаш)` : 'Туулган күнү жазылган эмес'}</li>
        <li className="flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />Катталды: {fmtDate(p.createdAt)}</li>
        <li className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden />Акыркы тест: {sm.lastActivity ? fmtDateTime(sm.lastActivity) : '—'}</li>
      </ul>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Тыйын (баланс)" value={p.coins} sub={`этаптардан: ${sm.coinsFromStages}`} />
        <Stat label="Мелдештер" value={sm.contests} />
        <Stat label="Тапшырган этап" value={sm.stagesDone} />
        <Stat label="Мыкты орун" value={sm.bestRank ?? '—'} />
        <Stat label="Туура жооптор" value={`${pct(sm.correct, sm.questions)}%`} sub={`${sm.correct} / ${sm.questions}`} />
        <Stat label="Тесттерге кеткен убакыт" value={fmtClock(sm.timeMs)} />
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-xl">Мелдештер жана этаптар</h2>
        {data.contests.length
          ? <div className="grid gap-4">{data.contests.map((c) => <ContestBlock key={c._id} c={c} />)}</div>
          : <p className="panel p-4 text-muted">Бир да мелдешке катталган эмес.</p>}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-xl">Тыйын тарыхы</h2>
        <CoinHistory id={p._id} version={version} />
      </section>

      {modal === 'edit' && <EditModal p={p} onClose={() => setModal(null)} onSaved={() => { setModal(null); saved(); }} />}
      {modal === 'coins' && <CoinsModal p={p} onClose={() => setModal(null)} onSaved={saved} />}
    </>
  );
}
