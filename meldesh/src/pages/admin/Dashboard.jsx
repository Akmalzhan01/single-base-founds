import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarClock, ChevronRight, FileQuestion, PencilLine, Plus, Radio, Users } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { useNow } from '../../lib/clock';
import { MONTHS, fmtClock, fmtShort } from '../../lib/format';
import { Coin } from '../../components/Coin';
import { ErrorBox, Loading } from '../../components/ui';
import { PageHead, errMsg, questionsLabel } from './adminUi';

const WEEKDAYS = ['жекшемби', 'дүйшөмбү', 'шейшемби', 'шаршемби', 'бейшемби', 'жума', 'ишемби'];
const num = (n) => Number(n || 0).toLocaleString('ru-RU');
const pct = (a, b) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0);
const dayLabel = (key) => { const [, m, d] = key.split('-').map(Number); return `${d}-${MONTHS[m - 1]}`; };

// "2 саат 15 мүн", "3 күн 4 саат", "12 мүн"
function span(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60); const mm = m % 60;
  if (d) return `${d} күн${h ? ` ${h} саат` : ''}`;
  if (h) return `${h} саат${mm ? ` ${mm} мүн` : ''}`;
  return `${mm} мүн`;
}
function ago(date, now) {
  const ms = now - new Date(date);
  if (ms < 60000) return 'азыр эле';
  if (ms < 24 * 3600000) return `${span(ms)} мурун`;
  return fmtShort(date);
}

function Section({ title, icon: Icon, action, children, className = '' }) {
  return (
    <section className={`panel flex min-w-0 flex-col ${className}`}>
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        {Icon && <Icon className="size-5 text-felt-ink" aria-hidden />}
        <h2 className="text-lg">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      <div className="flex-1">{children}</div>
    </section>
  );
}

const more = (to, label) => (
  <Link to={to} className="inline-flex items-center gap-0.5 text-sm font-semibold text-felt-ink no-underline hover:underline">
    {label}<ChevronRight className="size-4" aria-hidden />
  </Link>
);

function Kpi({ label, value, sub, icon }) {
  return (
    <div className="panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 flex items-center gap-2 text-3xl font-semibold tnum">{icon}{value}</p>
      {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
    </div>
  );
}

function Bar({ value, tone = 'bg-felt', label }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-wool" role="img" aria-label={label}>
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${value}%` }} />
    </div>
  );
}

// ---------- Азыр жүрүп жаткан этаптар ----------
function LiveStage({ s, now }) {
  const total = new Date(s.endsAt) - new Date(s.startsAt);
  const passed = pct(now - new Date(s.startsAt), total);
  const left = new Date(s.endsAt) - now;
  return (
    <li className="grid gap-3 px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-sm text-muted">{s.contest.title}</p>
          <Link to={`/admin/stages/${s._id}`} className="font-semibold text-ink no-underline hover:text-felt-ink">
            {s.order}-этап: {s.title}
          </Link>
        </div>
        <p className="text-sm sm:text-right">
          <span className="font-semibold tnum">{span(left)}</span> <span className="text-muted">калды</span>
          <span className="block text-muted tnum">{fmtShort(s.endsAt)} жабылат</span>
        </p>
      </div>
      <Bar value={passed} tone="bg-saffron" label={`Этаптын убактысынын ${passed}% өттү`} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
        <div><dt className="text-muted">Катталган</dt><dd className="text-lg font-semibold tnum">{num(s.registered)}</dd></div>
        <div><dt className="text-muted">Тапшырды</dt><dd className="text-lg font-semibold tnum">{num(s.finished)} <span className="text-sm font-normal text-muted">({pct(s.finished, s.registered)}%)</span></dd></div>
        <div>
          <dt className="text-muted">Азыр тапшырууда</dt>
          <dd className="flex items-center gap-1.5 text-lg font-semibold tnum">
            {s.active > 0 && <span className="size-2 animate-pulse rounded-full bg-berry motion-reduce:animate-none" aria-hidden />}
            {num(s.active)}
          </dd>
        </div>
        <div><dt className="text-muted">Орточо натыйжа</dt><dd className="text-lg font-semibold tnum">{s.avgPct == null ? '—' : `${s.avgPct}%`}</dd></div>
      </dl>
    </li>
  );
}

// ---------- 14 күндүк активдүүлүк ----------
const SERIES = [
  { key: 'registered', label: 'Жаңы катталгандар', color: '#009746' },
  { key: 'finished', label: 'Тапшырылган тесттер', color: '#2F8FD8' },
];

// Y огу: бүтүн сандуу 2–4 кадам (1, 2, 5, 10, 20, 50…)
function scale(v) {
  let step = 1;
  for (let k = 1; ; k *= 10) {
    const s = [1, 2, 5].map((m) => m * k).find((x) => v / x <= 4);
    if (s) { step = s; break; }
  }
  const max = Math.max(step, Math.ceil(v / step) * step);
  const ticks = [];
  for (let t = max; t >= 0; t -= step) ticks.push(t);
  return { max, ticks };
}

function Activity({ daily }) {
  const [hover, setHover] = useState(null);
  const { max, ticks } = scale(Math.max(1, ...daily.flatMap((d) => [d.registered, d.finished])));
  const sum = (k) => daily.reduce((a, d) => a + d[k], 0);
  const h = hover == null ? null : daily[hover];
  return (
    <div className="flex h-full flex-col p-4">
      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2">
            <span className="size-3 rounded-[3px]" style={{ background: s.color }} aria-hidden />
            {s.label}: <span className="font-semibold tnum">{num(sum(s.key))}</span>
          </span>
        ))}
      </div>
      <div className="relative grid min-h-56 flex-1 grid-cols-[auto_1fr] grid-rows-[1fr_auto] gap-x-2">
        <div className="flex flex-col justify-between text-right text-xs text-muted tnum" aria-hidden>
          {ticks.map((t) => <span key={t} className="-my-2">{t}</span>)}
        </div>
        <div className="relative">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-line" style={{ bottom: `${(t / max) * 100}%` }} aria-hidden />
          ))}
          <ol className="absolute inset-0 flex items-end" onMouseLeave={() => setHover(null)}>
            {daily.map((d, i) => (
              <li
                key={d.day}
                className={`relative flex h-full flex-1 items-end justify-center gap-[2px] rounded-md ${hover === i ? 'bg-wool' : ''}`}
                onMouseEnter={() => setHover(i)}
                tabIndex={0}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${dayLabel(d.day)}: ${d.registered} катталды, ${d.finished} тест тапшырылды`}
              >
                {SERIES.map((s) => (
                  <span
                    key={s.key}
                    className="w-[min(14px,32%)] rounded-t-[4px]"
                    style={{ height: d[s.key] ? `${(d[s.key] / max) * 100}%` : 0, minHeight: d[s.key] ? 3 : 0, background: s.color }}
                  />
                ))}
              </li>
            ))}
          </ol>
          {h && (
            <div
              className="pointer-events-none absolute -top-2 z-10 w-max -translate-x-1/2 -translate-y-full rounded-xl bg-pine px-3 py-2 text-sm text-white shadow-lg"
              style={{ left: `${((hover + 0.5) / daily.length) * 100}%` }}
            >
              <p className="font-semibold">{dayLabel(h.day)}</p>
              {SERIES.map((s) => (
                <p key={s.key} className="flex items-center gap-2 tnum">
                  <span className="size-2.5 rounded-[2px]" style={{ background: s.color }} aria-hidden />{s.label}: {h[s.key]}
                </p>
              ))}
            </div>
          )}
        </div>
        <span />
        <div className="mt-1.5 flex text-xs text-muted" aria-hidden>
          {daily.map((d, i) => (
            <span key={d.day} className="flex-1 text-center tnum">
              {i === daily.length - 1 ? 'бүгүн' : i % 2 === 1 ? '' : Number(d.day.slice(8))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Жаштар ----------
function Ages({ ages }) {
  if (!ages.length) return <p className="p-4 text-muted">Туулган күнү жазылган катышуучу жок.</p>;
  const max = Math.max(...ages.map((a) => a.n));
  const total = ages.reduce((s, a) => s + a.n, 0);
  return (
    <ul className="grid gap-1.5 p-4">
      {ages.map((a) => (
        <li key={a.age} className="grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 text-sm">
          <span className="text-muted tnum">{a.age} жаш</span>
          <span className="h-4 rounded-r-[4px] bg-felt" style={{ width: `${Math.max(3, (a.n / max) * 100)}%` }} />
          <span className="text-right font-semibold tnum">{a.n} <span className="font-normal text-muted">{pct(a.n, total)}%</span></span>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const { data, error, reload } = useLoad(() => adminApi('/stats').then((r) => r.data), []);
  const now = useNow();
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  const today = new Date(now);
  const att = data.attention;
  const attentionCount = att.drafts.length + att.emptyStages.length;

  return (
    <>
      <PageHead title="Башкы бет">
        <Link to="/admin/participants" className="btn btn-ghost"><Users className="size-4" aria-hidden />Катышуучулар</Link>
        <Link to="/admin/contests/new" className="btn btn-primary"><Plus className="size-4" aria-hidden />Жаңы мелдеш</Link>
      </PageHead>
      <p className="-mt-4 mb-6 text-muted">
        Бүгүн {today.getDate()}-{MONTHS[today.getMonth()]}, {WEEKDAYS[today.getDay()]}.
        {' '}{data.openStages.length ? `Азыр ${data.openStages.length} этап жүрүп жатат` : 'Азыр ачык этап жок'}
        {data.activeNow ? `, ${data.activeNow} бала тест тапшырып жатат.` : '.'}
      </p>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Катышуучулар" value={num(data.participants)} sub={`бүгүн +${data.newParticipants}, 7 күндө +${data.newWeek}`} />
        <Kpi label="Тапшырылган тесттер" value={num(data.attempts)} sub={`акыркы 24 саатта ${data.attemptsToday}`} />
        <Kpi label="Берилген тыйын" value={num(data.coinsGiven)} icon={<Coin className="size-7" />} sub="бардык этаптар жана сыйлыктар" />
        <Kpi
          label="Орточо натыйжа"
          value={data.avgPct == null ? '—' : `${data.avgPct}%`}
          sub={data.correctPct == null ? 'тест тапшырыла элек' : `туура жооптор ${data.correctPct}%`}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Section
          title="Азыр жүрүп жаткан этаптар" icon={Radio} className="lg:col-span-2"
          action={more('/admin/contests', 'Мелдештер')}
        >
          {data.openStages.length ? (
            <ul className="divide-y divide-line">
              {data.openStages.map((s) => <LiveStage key={s._id} s={s} now={now} />)}
            </ul>
          ) : <p className="p-4 text-muted">Азыр ачык этап жок. Жакында башталчу этаптар оң жакта.</p>}
        </Section>

        <div className="grid content-start gap-6">
          <Section title="Жакында башталат" icon={CalendarClock}>
            {data.upcomingStages.length ? (
              <ul className="divide-y divide-line">
                {data.upcomingStages.map((s) => (
                  <li key={s._id}>
                    <Link to={`/admin/stages/${s._id}`} className="block px-4 py-3 text-ink no-underline hover:bg-wool">
                      <p className="text-sm text-muted">{s.contest.title}</p>
                      <p className="font-medium">{s.order}-этап: {s.title}</p>
                      <p className="mt-0.5 text-sm text-muted tnum">
                        {fmtShort(s.startsAt)}, <span className="font-semibold text-ink">{span(new Date(s.startsAt) - now)}</span> калды.
                        {' '}{s.registered} катталган, {questionsLabel(s.questionCounts)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="p-4 text-muted">Жакынкы 30 күндө башталчу этап жок.</p>}
          </Section>

          {attentionCount > 0 && (
            <Section title="Көңүл буруңуз" icon={AlertTriangle}>
              <ul className="divide-y divide-line text-sm">
                {att.emptyStages.map((s) => (
                  <li key={s._id}>
                    <Link to={`/admin/stages/${s._id}`} className="flex gap-3 px-4 py-3 text-ink no-underline hover:bg-wool">
                      <FileQuestion className="mt-0.5 size-4 flex-none text-danger" aria-hidden />
                      <span>
                        <span className="font-medium">{s.contest}, {s.order}-этапта суроо жок.</span>
                        <span className="block text-muted">{fmtShort(s.startsAt)} башталат{s.published ? '' : ', жарыяланган эмес'}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {att.drafts.map((c) => (
                  <li key={c._id}>
                    <Link to={`/admin/contests/${c._id}`} className="flex gap-3 px-4 py-3 text-ink no-underline hover:bg-wool">
                      <PencilLine className="mt-0.5 size-4 flex-none text-saffron-dark" aria-hidden />
                      <span>
                        <span className="font-medium">{c.title}</span>
                        <span className="block text-muted">Долбоор, сайтта көрүнбөйт</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Section title="Акыркы 14 күн" className="lg:col-span-2">
          <Activity daily={data.daily} />
        </Section>
        <div className="grid content-start gap-6">
          <Section title="Эң көп тыйын" action={more('/admin/participants', 'Баары')}>
            {data.top.length ? (
              <ol className="divide-y divide-line">
                {data.top.map((p, i) => (
                  <li key={p._id}>
                    <Link to={`/admin/participants/${p._id}`} className="flex items-center gap-3 px-4 py-2.5 text-ink no-underline hover:bg-wool">
                      <span className={`grid size-7 flex-none place-items-center rounded-full text-sm font-bold ${i < 3 ? 'bg-saffron-tint text-saffron-dark' : 'bg-wool text-muted'}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{p.name}</span>
                        {p.age != null && <span className="text-sm text-muted">{p.age} жаш</span>}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold tnum"><Coin className="size-4" />{num(p.coins)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : <p className="p-4 text-muted">Азырынча эч ким тыйын ала элек.</p>}
          </Section>
          <Section title="Катышуучулардын жашы">
            <Ages ages={data.ages} />
          </Section>
        </div>
      </div>

      <div className="mt-6">
        <Section title="Акыркы тапшыруулар">
          {data.recent.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-muted">
                  <tr>
                    <th className="px-4 py-2 font-medium">Катышуучу</th>
                    <th className="px-4 py-2 font-medium">Этап</th>
                    <th className="px-4 py-2 font-medium">Тыйын</th>
                    <th className="px-4 py-2 font-medium">Туура</th>
                    <th className="px-4 py-2 font-medium">Убакыт</th>
                    <th className="px-4 py-2 font-medium">Качан</th>
                    <th className="px-2 py-2"><span className="sr-only">Жооптору</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recent.map((a) => (
                    <tr key={a._id} className="hover:bg-wool">
                      <td className="px-4 py-2.5">
                        {a.participant
                          ? <Link to={`/admin/participants/${a.participant._id}`} className="whitespace-nowrap font-medium text-ink no-underline hover:text-felt-ink">{a.participant.name}</Link>
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="block max-w-[22rem] truncate">{a.contest}</span>
                        <span className="text-muted">{a.stage ? `${a.stage.order}-этап` : ''}</span>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap font-semibold tnum">{a.score} <span className="font-normal text-muted">/ {a.maxScore}</span></td>
                      <td className="px-4 py-2.5 whitespace-nowrap tnum">{a.correctCount}/{a.total}</td>
                      <td className="px-4 py-2.5 tnum">{fmtClock(a.durationMs)}</td>
                      <td className="px-4 py-2.5 whitespace-nowrap text-muted">{ago(a.finishedAt, now)}</td>
                      <td className="px-2 py-2.5">
                        <Link to={`/admin/attempts/${a._id}`} className="inline-flex items-center whitespace-nowrap font-semibold text-felt-ink no-underline hover:underline">
                          Жооптору<ChevronRight className="size-4" aria-hidden />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="p-4 text-muted">Азырынча эч ким тест тапшыра элек.</p>}
        </Section>
      </div>
    </>
  );
}
