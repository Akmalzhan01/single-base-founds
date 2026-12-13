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
