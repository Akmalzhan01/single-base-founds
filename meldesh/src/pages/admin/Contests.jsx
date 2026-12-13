import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { adminApi } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { fmtDate } from '../../lib/format';
import { ErrorBox, Loading, Pill } from '../../components/ui';
import { PageHead, STATUS, errMsg } from './adminUi';

export default function Contests() {
  const { data, error, reload } = useLoad(() => adminApi('/contests').then((r) => r.data), []);
  return (
    <>
      <PageHead title="Мелдештер">
        <Link to="/admin/contests/new" className="btn btn-primary"><Plus className="size-5" aria-hidden />Жаңы мелдеш</Link>
      </PageHead>
      {error && <ErrorBox text={errMsg(error)} onRetry={reload} retryLabel="Кайра жүктөө" />}
      {!data && !error && <Loading />}
      {data && !data.length && (
        <div className="panel p-6">
          <p className="text-muted">Мелдеш али түзүлгөн жок. Биринчи мелдешти түзүп, андан кийин этаптарды жана суроолорду кошуңуз.</p>
          <Link to="/admin/contests/new" className="btn btn-primary mt-4">Мелдеш түзүү</Link>
        </div>
      )}
      {data?.length > 0 && (
        <ul className="panel divide-y divide-line">
          {data.map((c) => (
            <li key={c._id}>
              <Link to={`/admin/contests/${c._id}`} className="grid gap-1 px-4 py-4 text-ink no-underline hover:bg-wool sm:grid-cols-[1fr_auto] sm:items-center">
                <span>
                  <span className="block font-semibold">{c.title.ky}</span>
                  <span className="text-sm text-muted">{c.stageCount} этап, {c.participants} катышуучу, түзүлдү {fmtDate(c.createdAt)}</span>
                </span>
                <Pill tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Pill>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
