import { useEffect, useRef } from 'react';
import { Award, Download, ListChecks, Lock } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { fmtShort } from '../lib/format';
import { splitMs, useNow } from '../lib/clock';

// Медалдын түсү — PDF дипломдогудай: алтын, күмүш, коло
const METAL = {
  1: ['#F6B92B', '#C27F08', '#5B3A00'],
  2: ['#D3DADF', '#8D9AA3', '#33424B'],
  3: ['#E0A577', '#A8693C', '#4D2A10'],
};

// Дипломдун кичине көрүнүшү (PDFтин окшошу): шырдак алкак, медаль, аталыш, баланын аты
export function DiplomaThumb({ rank, name, className = '' }) {
  const { t } = useI18n();
  const winner = rank >= 1 && rank <= 3;
  const m = METAL[rank];
  return (
    <div className={`diploma-thumb ${className}`} aria-hidden>
      <div className="diploma-paper">
        {winner
          ? <span className="diploma-medal" style={{ '--m': m[0], '--e': m[1], '--i': m[2] }}>{rank}</span>
          : <img src="/karavan-logo-96.png" alt="" className="diploma-logo" />}
        <span className="diploma-title" data-win={winner}>{t(winner ? 'cert.titleDiploma' : 'cert.titleCert')}</span>
        <span className="diploma-name">{name}</span>
        <span className="diploma-line" />
        <span className="diploma-line diploma-line-short" />
      </div>
    </div>
  );
}

// Этап жабылганга чейин калган убакыт; жабылганда onDone бир жолу чакырылат
function EndsIn({ endsAt, onDone }) {
  const { t } = useI18n();
  const now = useNow();
  const ms = new Date(endsAt).getTime() - now;
  const over = ms <= 0;
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    if (!over) return undefined;
    // Сервер да этапты жабык деп эсептеши үчүн бир аз күтөбүз
    const id = setTimeout(() => cb.current?.(), 1500);
    return () => clearTimeout(id);
  }, [over]);
  const x = splitMs(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return (
    <p className="mt-4 flex flex-wrap items-baseline gap-x-2 rounded-2xl bg-wool px-4 py-3 font-extrabold text-muted">
      {t('reward.left')}
      <span role="timer" className="font-display text-[1.5rem] font-black text-ink tnum">
        {x.d > 0 && `${x.d} ${t('clock.days')} `}{pad(x.h)}:{pad(x.m)}:{pad(x.s)}
      </span>
    </p>
  );
}

// Тест бүткөндөн кийин: этап ачык болсо — эмне качан ачыларын, жабылса — диплом жана жооптор
export function Rewards({ stage, rank, name, certificates, reviewOpen, onRefresh }) {
  const { t, lang } = useI18n();
  const ended = stage.phase === 'ended';
  const winner = rank >= 1 && rank <= 3;
  const href = `/api/meldesh/stages/${stage._id}/certificate?lang=${lang}`;

  if (!ended) {
    return (
      <section className="panel mt-7 p-5 text-left">
        <h2 className="flex items-center gap-2 text-[1.35rem]">
          <span className="grid size-9 flex-none place-items-center rounded-full bg-sun-tint"><Lock className="size-5 text-saffron-dark" aria-hidden /></span>
          {t('reward.lockedTitle')}
        </h2>
        <p className="mt-2 font-bold text-muted">{t('reward.lockedLead', { d: fmtShort(stage.endsAt, lang) })}</p>
        <ul className="mt-3 grid gap-2 font-extrabold">
          {certificates && (
            <li className="flex items-center gap-2"><Award className="size-5 flex-none text-saffron-dark" aria-hidden />{t('reward.lockedDiploma')}</li>
          )}
          <li className="flex items-center gap-2"><ListChecks className="size-5 flex-none text-sky" aria-hidden />{t('reward.lockedAnswers')}</li>
        </ul>
        <EndsIn endsAt={stage.endsAt} onDone={onRefresh} />
      </section>
    );
  }

  return (
    <section className="reward-ready panel mt-7 border-sun p-5 text-left shadow-[0_5px_0_var(--color-sun-dark)]">
      <h2 className="text-[1.6rem]">
        {certificates ? t(winner ? 'reward.diplomaReady' : 'reward.certReady') : t('reward.answersReady')}
      </h2>
      {certificates && (
        <>
          <p className="mt-1 font-bold text-muted">{t('reward.lead')}</p>
          <a href={href} download className="diploma-link mt-4 block" aria-label={t(winner ? 'cert.diploma' : 'cert.certificate')}>
            <DiplomaThumb rank={rank} name={name} />
          </a>
        </>
      )}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {certificates && (
          <a href={href} download className={`btn ${winner ? 'btn-sun' : 'btn-primary'}`}>
            <Download className="size-5" aria-hidden />{t(winner ? 'cert.diploma' : 'cert.certificate')}
          </a>
        )}
        {reviewOpen && (
          <a href="#answers" className="btn btn-sky"><ListChecks className="size-5" aria-hidden />{t('result.review')}</a>
        )}
      </div>
    </section>
  );
}
