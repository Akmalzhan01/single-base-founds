// Мелдештин жалпы абалы (тизмедеги белги үчүн)
export function contestTone(c) {
  const now = Date.now();
  const stages = c.stages;
  const live = stages ? stages.some((s) => s.phase === 'open') : Boolean(c.currentStage);
  const endsAt = stages ? stages.reduce((m, s) => Math.max(m, new Date(s.endsAt).getTime()), 0) : new Date(c.endsAt || 0).getTime();
  if (live) return { tone: 'live', key: 'status.live' };
  if (c.status === 'archived' || (endsAt && endsAt < now)) return { tone: 'done', key: 'status.finished' };
  if (c.registrationOpen) return { tone: 'open', key: 'status.registration' };
  return { tone: 'soon', key: 'status.soon' };
}

// Бүткөн этаптын жоопторун көрүүгө болобу
export const canReview = (s) => s.answersMode === 'finish' || (s.answersMode === 'end' && s.phase === 'ended');

// Мелдештин жаш чеги: "7–12 жаш", "10 жаштан баштап", "8 жашка чейин" же null
export function ageRange(c, t) {
  if (c.ageMin && c.ageMax) return c.ageMin === c.ageMax ? t('age.n', { n: c.ageMin }) : t('age.range', { a: c.ageMin, b: c.ageMax });
  if (c.ageMin) return t('age.from', { n: c.ageMin });
  if (c.ageMax) return t('age.upTo', { n: c.ageMax });
  return null;
}
