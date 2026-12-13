import { Link } from 'react-router-dom';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtShort } from '../../lib/format';
import { ErrorBox, Loading } from '../../components/ui';
import { PageHead, Stat, errMsg } from './adminUi';

export default function Dashboard() {
  const { data, error, reload } = useLoad(() => adminApi('/stats').then((r) => r.data), []);
  if (error) return <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHead title="Башкы бет">
        <Link to="/admin/contests/new" className="btn btn-primary">Жаңы мелдеш</Link>
      </PageHead>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Катышуучулар" value={data.participants} sub={`акыркы 24 саатта +${data.newParticipants}`} />
        <Stat label="Жарыяланган мелдештер" value={data.contests} />
        <Stat label="Тапшырылган тесттер" value={data.attempts} />
        <Stat label="24 саатта башталган тест" value={data.attemptsToday} />
      </div>
      <section className="mt-8">
        <h2 className="mb-3 text-xl">Азыр жүрүп жаткан этаптар</h2>
        {data.openStages.length ? (
          <ul className="panel divide-y divide-line">
            {data.openStages.map((s) => (
              <li key={s._id}>
                <Link to={`/admin/stages/${s._id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-ink no-underline hover:bg-wool">
                  <span><span className="font-medium">{s.title.ky}</span> <span className="text-muted">({s.contest?.title?.ky})</span></span>
                  <span className="text-sm text-muted tnum">{fmtShort(s.endsAt)} чейин</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="panel p-4 text-muted">Азыр ачык этап жок.</p>}
      </section>
    </>
  );
}
