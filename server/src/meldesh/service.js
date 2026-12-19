// Мелдештин негизги логикасы: этаптын абалы, катышууга уруксат, упай эсептөө, рейтинг.
const mongoose = require('mongoose');
const { Contest, Stage, Entry, Attempt } = require('./models');
const coins = require('./coins');

const LANGS = ['ky', 'uz'];
const GRACE_MS = 10 * 1000; // тармак кечиккенде акыркы жоопту кабыл алуу үчүн

// ---- Жаш ----
const ageAt = (birthDate, at = new Date()) => {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  let a = at.getUTCFullYear() - b.getUTCFullYear();
  const m = at.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < b.getUTCDate())) a -= 1;
  return a;
};
// "2016-05-21" → Date (UTC түн ортосу); 3–99 жаш гана
const parseBirthDate = (v) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1) return null; // 31-февраль ж.б.
  const age = ageAt(d);
  return age >= 3 && age <= 99 ? d : null;
};
const ageAllowed = (contest, age) =>
  age !== null && (!contest.ageMin || age >= contest.ageMin) && (!contest.ageMax || age <= contest.ageMax);
const byAge = (contest) => contest?.groupByAge !== false;

const pick = (obj, lang) => {
  if (!obj) return '';
  return (LANGS.includes(lang) && obj[lang]) || obj.ky || '';
};

// ---- Аралаштыруу (ар бир катышуучуга туруктуу тартип) ----
const rng = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const shuffle = (arr, seed) => {
  const out = arr.slice();
  const r = rng(seed);
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// ---- Этаптын убакыт абалы ----
const stagePhase = (stage, now = new Date()) => {
  if (now < stage.startsAt) return 'upcoming';
  if (now > stage.endsAt) return 'ended';
  return 'open';
};

const sortedStages = (stages) => stages.slice().sort((a, b) => a.order - b.order || a.startsAt - b.startsAt);

// ---- Упай ----
const scoreAttempt = (attempt, stage) => {
  const byId = new Map(stage.questions.map((q) => [String(q._id), q]));
  const chosen = new Map(attempt.answers.map((a) => [String(a.question), String(a.option)]));
  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  for (const qid of attempt.questionIds) {
    const q = byId.get(String(qid));
    if (!q) continue; // админ суроону өчүрсө — эсепке кирбейт
    maxScore += q.points;
    const opt = q.options.find((o) => String(o._id) === chosen.get(String(qid)));
    if (opt?.correct) {
      score += q.points;
      correctCount += 1;
    }
  }
  return { score, maxScore, correctCount };
};

const finalize = async (attempt, stage, now = new Date()) => {
  if (attempt.status === 'finished') return attempt;
  const end = now > attempt.deadline ? attempt.deadline : now;
  Object.assign(attempt, scoreAttempt(attempt, stage), {
    status: 'finished',
    finishedAt: end,
    durationMs: Math.max(0, end - attempt.startedAt),
  });
  await attempt.save();
  await coins.awardStage(attempt);
  return attempt;
};

// Убактысы бүткөн, бирок аяктабай калган аракеттерди жабат
const finalizeExpired = async (stageIds) => {
  const ids = [].concat(stageIds);
  const expired = await Attempt.find({ stage: { $in: ids }, status: 'active', deadline: { $lt: new Date() } });
  if (!expired.length) return;
  const stages = await Stage.find({ _id: { $in: [...new Set(expired.map((a) => String(a.stage)))] } });
  const byId = new Map(stages.map((s) => [String(s._id), s]));
  await Promise.all(expired.map((a) => byId.get(String(a.stage)) && finalize(a, byId.get(String(a.stage)))));
};

// Админ суроолорду оңдогондо — аяктаган аракеттерди кайра эсептейт
const rescoreStage = async (stage) => {
  const attempts = await Attempt.find({ stage: stage._id, status: 'finished' });
  await Promise.all(attempts.map(async (a) => {
    Object.assign(a, scoreAttempt(a, stage));
    await a.save();
    await coins.awardStage(a); // упай өзгөрсө — тыйын да
  }));
  return attempts.length;
};

// ---- Рейтинг ----
const nameOf = (p) => (p ? `${p.firstName} ${p.lastName}`.trim() : '—');
// Ачык рейтингде балдардын фамилиясы кыскартылат: "Алия А."
const shortNameOf = (p) => (p ? `${p.firstName} ${p.lastName ? `${p.lastName[0]}.` : ''}`.trim() : '—');

// age — жаш боюнча чыпка (сан); жок болсо — баары
const stageRanking = async (stageId, { age } = {}) => {
  await finalizeExpired(stageId);
  const rows = await Attempt.find({ stage: stageId, status: 'finished', ...(age ? { age } : {}) })
    .sort({ score: -1, durationMs: 1, finishedAt: 1 })
    .populate('participant', 'firstName lastName')
    .lean();
  return rows.map((r, i) => ({
    rank: i + 1,
    participant: r.participant?._id,
    name: nameOf(r.participant),
    shortName: shortNameOf(r.participant),
    age: r.age || null,
    score: r.score,
    maxScore: r.maxScore,
    correctCount: r.correctCount,
    durationMs: r.durationMs,
    finishedAt: r.finishedAt,
  }));
};

// Жалпы рейтинг: бардык этаптардын упайы, тең болсо — жалпы убакыт аз болгону жогору
const contestRanking = async (contestId, stageIds, { age } = {}) => {
  await finalizeExpired(stageIds);
  const rows = await Attempt.aggregate([
    {
      $match: {
        contest: new mongoose.Types.ObjectId(String(contestId)),
        stage: { $in: stageIds },
        status: 'finished',
        ...(age ? { age } : {}),
      },
    },
    { $sort: { startedAt: 1 } },
    {
      $group: {
        _id: '$participant',
        score: { $sum: '$score' },
        maxScore: { $sum: '$maxScore' },
        durationMs: { $sum: '$durationMs' },
        stages: { $sum: 1 },
        age: { $last: '$age' },
        byStage: { $push: { stage: '$stage', score: '$score', maxScore: '$maxScore' } },
      },
    },
    { $sort: { score: -1, durationMs: 1 } },
    { $lookup: { from: 'meldesh_participants', localField: '_id', foreignField: '_id', as: 'p' } },
  ]);
  return rows.map((r, i) => ({
    rank: i + 1,
    participant: r._id,
    name: nameOf(r.p[0]),
    shortName: shortNameOf(r.p[0]),
    age: r.age || null,
    score: r.score,
    maxScore: r.maxScore,
    durationMs: r.durationMs,
    stages: r.stages,
    // Ар бир этапта канча тыйын алганы: { [stageId]: { score, maxScore } }
    byStage: Object.fromEntries(r.byStage.map((x) => [String(x.stage), { score: x.score, maxScore: x.maxScore }])),
  }));
};

// Катышуучунун бул этаптагы орду (жаштар өзүнчө болсо — өз жашынын ичинде)
const rankOf = async (attempt, contest) => {
  const grouped = byAge(contest) && attempt.age;
  const better = await Attempt.countDocuments({
    stage: attempt.stage,
    status: 'finished',
    ...(grouped ? { age: attempt.age } : {}),
    $or: [{ score: { $gt: attempt.score } }, { score: attempt.score, durationMs: { $lt: attempt.durationMs } }],
  });
  return { rank: better + 1, rankAge: grouped ? attempt.age : null };
};

// Мелдештеги жалпы орду
const contestRankOf = async (contest, stageIds, participantId, age) => {
  const grouped = byAge(contest) && age;
  const rows = await contestRanking(contest._id, stageIds, grouped ? { age } : {});
  const mine = rows.find((r) => String(r.participant) === String(participantId));
  return mine ? { ...mine, rankAge: grouped ? age : null, total: rows.length } : null;
};

// ---- Этапка катышууга уруксат ----
// Кайтарат: { ok, reason } — reason: not_registered | upcoming | ended | waiting_prev | not_qualified
const eligibility = async ({ stage, stages, participant, registered, contest }) => {
  if (!registered) return { ok: false, reason: 'not_registered' };
  const phase = stagePhase(stage);
  if (phase === 'upcoming') return { ok: false, reason: 'upcoming' };
  if (phase === 'ended') return { ok: false, reason: 'ended' };
  const list = sortedStages(stages);
  const idx = list.findIndex((s) => String(s._id) === String(stage._id));
  const prev = idx > 0 ? list[idx - 1] : null;
  if (prev && prev.advanceTop > 0) {
    if (stagePhase(prev) !== 'ended') return { ok: false, reason: 'waiting_prev' };
    const mine = await Attempt.findOne({ stage: prev._id, participant: participant._id, status: 'finished' });
    if (!mine) return { ok: false, reason: 'not_qualified' };
    const { rank } = await rankOf(mine, contest);
    if (rank > prev.advanceTop) return { ok: false, reason: 'not_qualified' };
  }
  return { ok: true };
};

// ---- Катышуучуга көрсөтүлүүчү маалымат ----
const publicContest = (c, lang) => ({
  _id: c._id,
  title: pick(c.title, lang),
  description: pick(c.description, lang),
  image: c.image,
  status: c.status,
  registrationOpen: c.registrationOpen && c.status === 'published',
  groupByAge: byAge(c),
  ageMin: c.ageMin || 0,
  ageMax: c.ageMax || 0,
  certificates: c.certificates !== false,
});

const publicStage = (s, lang) => ({
  _id: s._id,
  order: s.order,
  title: pick(s.title, lang),
  description: pick(s.description, lang),
  startsAt: s.startsAt,
  endsAt: s.endsAt,
  durationMinutes: s.durationMinutes,
  questionCount: s.questions.length,
  maxScore: s.questions.reduce((sum, q) => sum + q.points, 0),
  advanceTop: s.advanceTop,
  answersMode: 'end',
  phase: stagePhase(s),
});

// Тест учурунда: туура жооптор ЖОК
const attemptQuestions = (attempt, stage) => {
  const byId = new Map(stage.questions.map((q) => [String(q._id), q]));
  return attempt.questionIds
    .map((qid) => byId.get(String(qid)))
    .filter(Boolean)
    .map((q) => {
      const opts = q.options.map((o) => ({ _id: o._id, text: o.text }));
      return {
        _id: q._id,
        text: q.text,
        image: q.image || '',
        points: q.points,
        options: stage.shuffleOptions ? shuffle(opts, attempt.seed ^ hash(String(q._id))) : opts,
      };
    });
};

const loadContest = async (id, { publishedOnly = true } = {}) => {
  if (!mongoose.isValidObjectId(id)) return null;
  const contest = await Contest.findById(id);
  if (!contest || (publishedOnly && contest.status === 'draft')) return null;
  return contest;
};

const contestStages = (contestId, { publishedOnly = true } = {}) =>
  Stage.find({ contest: contestId, ...(publishedOnly ? { published: true } : {}) }).sort({ order: 1, startsAt: 1 });

const entryOf = (contestId, participantId) =>
  (participantId ? Entry.findOne({ contest: contestId, participant: participantId }).lean() : null);
const isRegistered = async (contestId, participantId) => Boolean(await entryOf(contestId, participantId));
// Катышуучунун бул мелдештеги жаш тобу
const entryAge = (entry, participant) => entry?.age ?? ageAt(participant?.birthDate);

// Жоопторду көрүүгө болобу: тест бүткөн жана этап жабылган болсо (диплом менен бирге ачылат).
// Этап ачык турганда жооптор жашыруун — бала башкаларга айтып бербеши үчүн.
const reviewOpen = (stage, attempt) =>
  Boolean(attempt && attempt.status === 'finished' && stagePhase(stage) === 'ended');

module.exports = {
  LANGS,
  ageAt,
  parseBirthDate,
  ageAllowed,
  byAge,
  entryOf,
  entryAge,
  reviewOpen,
  GRACE_MS,
  pick,
  shuffle,
  stagePhase,
  sortedStages,
  scoreAttempt,
  finalize,
  finalizeExpired,
  rescoreStage,
  nameOf,
  stageRanking,
  contestRanking,
  rankOf,
  contestRankOf,
  eligibility,
  publicContest,
  publicStage,
  attemptQuestions,
  loadContest,
  contestStages,
  isRegistered,
};
