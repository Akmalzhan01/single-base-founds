// Мелдештин админ API'си: /api/meldesh/admin/...
const express = require('express');
const mongoose = require('mongoose');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const { Participant, Admin, Contest, Stage, Entry, Attempt, CoinTx } = require('./models');
const auth = require('./auth');
const svc = require('./service');
const coins = require('./coins');
const upload = require('./upload');
const { ZukkoSubmission, ZukkoLike } = require('./zukko/models');

const router = express.Router();
const loginLimiter = auth.createLimiter({ max: 6, windowMs: 15 * 60 * 1000 });

const adminView = (a) => ({ _id: a._id, name: a.name, login: a.login, role: a.role, isActive: a.isActive, createdAt: a.createdAt });
const str = (v, max = 20000) => String(v ?? '').trim().slice(0, max);
// Сүрөт — http(s) шилтемеси гана (Cloudinary же башка сайт), калганы бош
const imageUrl = (v) => { const u = str(v, 1000); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; };
const i18nIn = (v) => ({ ky: str(v?.ky), uz: str(v?.uz) });
const byId = async (Model, id, select) => {
  if (!mongoose.isValidObjectId(id)) throw new AppError('Табылган жок', 404);
  const doc = await Model.findById(id).select(select || '');
  if (!doc) throw new AppError('Табылган жок', 404);
  return doc;
};

// ---------- Кирүү ----------

router.post('/login', catchAsync(async (req, res, next) => {
  const login = str(req.body.login, 40).toLowerCase();
  const password = String(req.body.password || '');
  const key = `${auth.clientIp(req)}|${login}`;
  if (loginLimiter.blocked(key)) return next(new AppError('Өтө көп аракет. 15 мүнөттөн кийин кайталаңыз', 429));
  const admin = login && (await Admin.findOne({ login }).select('+password'));
  if (!admin || !(await admin.checkPassword(password)) || !admin.isActive) {
    loginLimiter.hit(key);
    return next(new AppError('Логин же сырсөз туура эмес', 401));
  }
  loginLimiter.reset(key);
  auth.setAuthCookie(res, 'admin', admin);
  res.json({ success: true, data: adminView(admin) });
}));

router.post('/logout', (req, res) => {
  auth.clearAuthCookie(res, 'admin');
  res.json({ success: true });
});

router.use(auth.requireAdmin);

router.get('/me', (req, res) => res.json({ success: true, data: adminView(req.admin) }));

router.put('/me', catchAsync(async (req, res, next) => {
  const admin = await Admin.findById(req.admin._id).select('+password');
  if (req.body.name) admin.name = str(req.body.name, 80);
  if (req.body.newPassword) {
    if (!(await admin.checkPassword(String(req.body.currentPassword || '')))) {
      return next(new AppError('Азыркы сырсөз туура эмес', 400));
    }
    if (String(req.body.newPassword).length < 8) return next(new AppError('Сырсөз кеминде 8 белги', 400));
    admin.password = String(req.body.newPassword);
    admin.tokenVersion += 1;
  }
  await admin.save();
  auth.setAuthCookie(res, 'admin', admin);
  res.json({ success: true, data: adminView(admin) });
}));

// ---------- Жалпы көрсөткүчтөр ----------

const TZ = 'Asia/Bishkek';
const DAYS = 14;
// Бишкек убактысы менен "YYYY-MM-DD" (графиктеги күндөр сервердин убакыт алкагына көз каранды болбосун)
const dayKey = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const perDay = (Model, field, match, since) => Model.aggregate([
  { $match: { ...match, [field]: { $gte: since } } },
  { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: `$${field}`, timezone: TZ } }, n: { $sum: 1 } } },
]);

router.get('/stats', catchAsync(async (req, res) => {
  const now = new Date();
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const since = new Date(now - DAYS * 24 * 60 * 60 * 1000);
  const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    participants, newParticipants, newWeek, contests, drafts, attempts, attemptsToday, activeNow,
    coinAgg, pctAgg, regDays, doneDays, openStages, upcoming, recent, top, births, draftList, emptyStages,
  ] = await Promise.all([
    Participant.countDocuments(),
    Participant.countDocuments({ createdAt: { $gte: dayAgo } }),
    Participant.countDocuments({ createdAt: { $gte: weekAgo } }),
    Contest.countDocuments({ status: 'published' }),
    Contest.countDocuments({ status: 'draft' }),
    Attempt.countDocuments({ status: 'finished' }),
    Attempt.countDocuments({ status: 'finished', finishedAt: { $gte: dayAgo } }),
    Attempt.countDocuments({ status: 'active', deadline: { $gt: now } }),
    CoinTx.aggregate([{ $match: { amount: { $gt: 0 } } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]),
    Attempt.aggregate([
      { $match: { status: 'finished', maxScore: { $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: { $divide: ['$score', '$maxScore'] } }, correct: { $sum: '$correctCount' }, questions: { $sum: { $size: '$questionIds' } } } },
    ]),
    perDay(Participant, 'createdAt', {}, since),
    perDay(Attempt, 'finishedAt', { status: 'finished' }, since),
    Stage.find({ published: true, startsAt: { $lte: now }, endsAt: { $gte: now } })
      .populate('contest', 'title status').select('title order contest startsAt endsAt durationMinutes questions.text questions.textUz questions.points').sort({ endsAt: 1 }).lean(),
    Stage.find({ published: true, startsAt: { $gt: now, $lte: soon } })
      .populate('contest', 'title status').select('title order contest startsAt endsAt durationMinutes questions.text questions.textUz questions.points').sort({ startsAt: 1 }).limit(6).lean(),
    Attempt.find({ status: 'finished' }).sort({ finishedAt: -1 }).limit(8)
      .populate('participant', 'firstName lastName').populate('contest', 'title').populate('stage', 'title order')
      .select('participant contest stage score maxScore correctCount questionIds durationMs finishedAt').lean(),
    Participant.find({ coins: { $gt: 0 } }).sort({ coins: -1, createdAt: 1 }).limit(5).select('firstName lastName coins birthDate').lean(),
    Participant.find({ birthDate: { $ne: null } }).select('birthDate -_id').lean(),
    Contest.find({ status: 'draft' }).sort({ updatedAt: -1 }).limit(5).select('title').lean(),
    Stage.find({ 'questions.0': { $exists: false }, endsAt: { $gte: now } })
      .populate('contest', 'title').select('title order contest published startsAt').sort({ startsAt: 1 }).limit(5).lean(),
  ]);

  // Ар бир этап: катталгандар, баштагандар, бүтүргөндөр, азыр тапшырып жаткандар
  const stageIds = [...openStages, ...upcoming].map((s) => s._id);
  const contestIds = [...new Set([...openStages, ...upcoming].map((s) => String(s.contest?._id)))]
    .filter((id) => mongoose.isValidObjectId(id)).map((id) => new mongoose.Types.ObjectId(id));
  const [byStage, byContest] = await Promise.all([
    Attempt.aggregate([
      { $match: { stage: { $in: stageIds } } },
      { $group: {
        _id: '$stage',
        started: { $sum: 1 },
        finished: { $sum: { $cond: [{ $eq: ['$status', 'finished'] }, 1, 0] } },
        active: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'active'] }, { $gt: ['$deadline', now] }] }, 1, 0] } },
        avg: { $avg: { $cond: [{ $and: [{ $eq: ['$status', 'finished'] }, { $gt: ['$maxScore', 0] }] }, { $divide: ['$score', '$maxScore'] }, null] } },
      } },
    ]),
    Entry.aggregate([{ $match: { contest: { $in: contestIds } } }, { $group: { _id: '$contest', n: { $sum: 1 } } }]),
  ]);
  const st = new Map(byStage.map((x) => [String(x._id), x]));
  const reg = new Map(byContest.map((x) => [String(x._id), x.n]));
  const stageView = (s) => {
    const x = st.get(String(s._id)) || {};
    return {
      _id: s._id, title: s.title?.ky, order: s.order,
      contest: { _id: s.contest?._id, title: s.contest?.title?.ky || '—' },
      startsAt: s.startsAt, endsAt: s.endsAt, durationMinutes: s.durationMinutes,
      questionCounts: svc.questionStats(s.questions).questionCounts,
      registered: reg.get(String(s.contest?._id)) || 0,
      started: x.started || 0, finished: x.finished || 0, active: x.active || 0,
      avgPct: x.avg == null ? null : Math.round(x.avg * 100),
    };
  };

  // Акыркы 14 күн (бүгүн да кошо), бош күндөр нөл менен
  const regMap = new Map(regDays.map((d) => [d._id, d.n]));
  const doneMap = new Map(doneDays.map((d) => [d._id, d.n]));
  const daily = [];
  for (let i = DAYS - 1; i >= 0; i -= 1) {
    const key = dayKey(new Date(now - i * 24 * 60 * 60 * 1000));
    daily.push({ day: key, registered: regMap.get(key) || 0, finished: doneMap.get(key) || 0 });
  }

  // Жаштар боюнча бөлүнүш
  const ageCount = new Map();
  for (const p of births) {
    const a = svc.ageAt(p.birthDate);
    if (a != null && a >= 3 && a <= 25) ageCount.set(a, (ageCount.get(a) || 0) + 1);
  }
  const ages = [...ageCount.entries()].sort((a, b) => a[0] - b[0]).map(([age, n]) => ({ age, n }));

  res.json({
    success: true,
    data: {
      participants, newParticipants, newWeek, contests, drafts, attempts, attemptsToday, activeNow,
      coinsGiven: coinAgg[0]?.sum || 0,
      avgPct: pctAgg[0] ? Math.round(pctAgg[0].avg * 100) : null,
      correctPct: pctAgg[0]?.questions ? Math.round((pctAgg[0].correct / pctAgg[0].questions) * 100) : null,
      daily,
      openStages: openStages.map(stageView),
      upcomingStages: upcoming.map(stageView),
      recent: recent.map((a) => ({
        _id: a._id,
        participant: a.participant ? { _id: a.participant._id, name: svc.nameOf(a.participant) } : null,
        contest: a.contest?.title?.ky || '—',
        stage: a.stage ? { _id: a.stage._id, order: a.stage.order, title: a.stage.title?.ky } : null,
        score: a.score, maxScore: a.maxScore, correctCount: a.correctCount, total: a.questionIds?.length || 0,
        durationMs: a.durationMs, finishedAt: a.finishedAt,
      })),
      top: top.map((p) => ({ _id: p._id, name: svc.nameOf(p), coins: p.coins, age: svc.ageAt(p.birthDate) })),
      ages,
      attention: {
        drafts: draftList.map((c) => ({ _id: c._id, title: c.title?.ky })),
        emptyStages: emptyStages.map((s) => ({
          _id: s._id, title: s.title?.ky, order: s.order, published: s.published, startsAt: s.startsAt,
          contest: s.contest?.title?.ky || '—',
        })),
      },
    },
  });
}));

// ---------- Сүрөт жүктөө (Cloudinary) ----------

router.post('/upload', upload.single, catchAsync(async (req, res, next) => {
  if (!req.file) return next(new AppError('Сүрөт тандалган жок', 400));
  const url = await upload.toCloud(req.file);
  res.status(201).json({ success: true, data: { url } });
}));

// ---------- Мелдештер ----------

const ageNum = (v) => Math.min(99, Math.max(0, Math.floor(Number(v)) || 0));
const contestIn = (body) => ({
  title: i18nIn(body.title),
  description: i18nIn(body.description),
  image: imageUrl(body.image),
  status: ['draft', 'published', 'archived'].includes(body.status) ? body.status : 'draft',
  registrationOpen: body.registrationOpen !== false,
  groupByAge: body.groupByAge !== false,
  ageMin: ageNum(body.ageMin),
  ageMax: ageNum(body.ageMax),
  certificates: body.certificates !== false,
});

router.get('/contests', catchAsync(async (req, res) => {
  const contests = await Contest.find().sort({ createdAt: -1 }).lean();
  const ids = contests.map((c) => c._id);
  const [entries, stages] = await Promise.all([
    Entry.aggregate([{ $match: { contest: { $in: ids } } }, { $group: { _id: '$contest', n: { $sum: 1 } } }]),
    Stage.aggregate([{ $match: { contest: { $in: ids } } }, { $group: { _id: '$contest', n: { $sum: 1 } } }]),
  ]);
  const e = new Map(entries.map((x) => [String(x._id), x.n]));
  const s = new Map(stages.map((x) => [String(x._id), x.n]));
  res.json({
    success: true,
    data: contests.map((c) => ({ ...c, participants: e.get(String(c._id)) || 0, stageCount: s.get(String(c._id)) || 0 })),
  });
}));

router.post('/contests', catchAsync(async (req, res, next) => {
  const data = contestIn(req.body);
  if (!data.title.ky) return next(new AppError('Аталышы (кыргызча) милдеттүү', 400));
  if (data.ageMin && data.ageMax && data.ageMin > data.ageMax) return next(new AppError('Жаш чеги туура эмес: «баштап» «чейин»ден чоң', 400));
  res.status(201).json({ success: true, data: await Contest.create(data) });
}));

router.get('/contests/:id', catchAsync(async (req, res) => {
  const contest = await byId(Contest, req.params.id);
  const stages = await Stage.find({ contest: contest._id }).sort({ order: 1, startsAt: 1 }).lean();
  const counts = await Attempt.aggregate([
    { $match: { contest: contest._id } },
    { $group: { _id: '$stage', total: { $sum: 1 }, finished: { $sum: { $cond: [{ $eq: ['$status', 'finished'] }, 1, 0] } } } },
  ]);
  const cnt = new Map(counts.map((c) => [String(c._id), c]));
  res.json({
    success: true,
    data: {
      ...contest.toObject(),
      participants: await Entry.countDocuments({ contest: contest._id }),
      stages: stages.map(({ questions, ...s }) => ({
        ...s,
        phase: svc.stagePhase(s),
        ...svc.questionStats(questions),
        attempts: cnt.get(String(s._id))?.total || 0,
        finished: cnt.get(String(s._id))?.finished || 0,
      })),
    },
  });
}));

router.put('/contests/:id', catchAsync(async (req, res, next) => {
  const contest = await byId(Contest, req.params.id);
  const data = contestIn(req.body);
  if (!data.title.ky) return next(new AppError('Аталышы (кыргызча) милдеттүү', 400));
  if (data.ageMin && data.ageMax && data.ageMin > data.ageMax) return next(new AppError('Жаш чеги туура эмес: «баштап» «чейин»ден чоң', 400));
  contest.set(data);
  await contest.save();
  res.json({ success: true, data: contest });
}));

router.delete('/contests/:id', catchAsync(async (req, res) => {
  const contest = await byId(Contest, req.params.id);
  await coins.dropAttempts({ contest: contest._id }); // тыйындары да кетет
  await Promise.all([
    Entry.deleteMany({ contest: contest._id }),
    Stage.deleteMany({ contest: contest._id }),
  ]);
  await contest.deleteOne();
  res.json({ success: true });
}));

router.get('/contests/:id/participants', catchAsync(async (req, res) => {
  const contest = await byId(Contest, req.params.id);
  const entries = await Entry.find({ contest: contest._id }).sort({ createdAt: -1 })
    .populate('participant', 'firstName lastName phone birthDate isActive').lean();
  res.json({
    success: true,
    data: entries.filter((e) => e.participant).map((e) => ({ ...e.participant, age: e.age ?? svc.ageAt(e.participant.birthDate), joinedAt: e.createdAt })),
  });
}));

router.delete('/contests/:id/participants/:pid', catchAsync(async (req, res) => {
  const contest = await byId(Contest, req.params.id);
  if (!mongoose.isValidObjectId(req.params.pid)) throw new AppError('Табылган жок', 404);
  await Entry.deleteOne({ contest: contest._id, participant: req.params.pid });
  await coins.dropAttempts({ contest: contest._id, participant: req.params.pid });
  res.json({ success: true });
}));

// ---------- Этаптар ----------

const stageIn = (body, existing) => {
  const toDate = (v) => {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const data = {
    order: Math.max(1, Math.floor(Number(body.order) || 1)),
    title: i18nIn(body.title),
    description: i18nIn(body.description),
    startsAt: toDate(body.startsAt),
    endsAt: toDate(body.endsAt),
    // Ар бир суроого убакыт (сек); тесттин жалпы убактысы ушундан эсептелет
    secondsPerQuestion: Math.min(600, Math.max(5, Math.floor(Number(body.secondsPerQuestion) || 30))),
    shuffleQuestions: body.shuffleQuestions !== false,
    shuffleOptions: body.shuffleOptions !== false,
    advanceTop: Math.max(0, Math.floor(Number(body.advanceTop) || 0)),
    answersMode: 'end',
    published: Boolean(body.published),
  };
  if (!data.title.ky) throw new AppError('Этаптын аталышы (кыргызча) милдеттүү', 400);
  if (!data.startsAt || !data.endsAt) throw new AppError('Башталыш жана аяктоо убактысын көрсөтүңүз', 400);
  if (data.endsAt <= data.startsAt) throw new AppError('Аяктоо убактысы башталыштан кийин болушу керек', 400);

  if (Array.isArray(body.questions)) {
    // Бар суроолордун/жооптордун _id'лери сакталат — катышуучулардын жооптору аларга байланган
    const known = new Set();
    for (const q of existing?.questions || []) {
      known.add(String(q._id));
      for (const o of q.options) known.add(String(o._id));
    }
    const keepId = (id) => (id && known.has(String(id)) ? { _id: id } : {});
    // Ар бир суроо бир тилге таандык (q.lang): кыргызча текст text'ке, өзбекчеси textUz'ка жазылат
    const seq = { ky: 0, uz: 0 };
    data.questions = body.questions.slice(0, 1000).map((q) => {
      const lang = q.lang === 'uz' || (!q.lang && !str(q.text) && str(q.textUz)) ? 'uz' : 'ky';
      const texts = (o, max) => ({
        text: q.lang === 'uz' ? '' : str(o.text, max),
        textUz: q.lang === 'ky' ? '' : str(o.textUz, max),
      });
      seq[lang] += 1;
      const no = `${lang === 'uz' ? 'Өзбекче' : 'Кыргызча'} ${seq[lang]}`;
      const own = texts(q, 4000);
      const options = (Array.isArray(q.options) ? q.options : [])
        .map((o) => ({ ...keepId(o._id), ...texts(o, 1000), correct: Boolean(o.correct) }))
        .filter((o) => o.text || o.textUz);
      if (!own.text && !own.textUz) throw new AppError(`${no}-суроонун тексти бош`, 400);
      if (options.length < 2) throw new AppError(`${no}-суроодо кеминде 2 жооп болушу керек`, 400);
      if (options.length > 10) throw new AppError(`${no}-суроодо 10дон ашык жооп`, 400);
      if (!options.some((o) => o.correct)) throw new AppError(`${no}-суроодо туура жооп белгиленген эмес`, 400);
      const points = Number(q.points);
      const secs = Math.floor(Number(q.seconds) || 0);
      return {
        ...keepId(q._id),
        ...own,
        image: imageUrl(q.image),
        points: Number.isFinite(points) ? Math.min(10000, Math.max(0, Math.round(points))) : 1,
        seconds: secs > 0 ? Math.min(600, Math.max(5, secs)) : 0, // 0 — этаптын жалпы убактысы
        options,
      };
    });
  }
  const qs = data.questions || existing?.questions || [];
  // Эки тилдин узунураагы боюнча
  const total = Math.max(...svc.LANGS.map((l) => svc.totalSeconds(data, svc.questionsFor({ questions: qs }, l))));
  data.durationMinutes = Math.min(600, Math.max(1, Math.ceil(total / 60)));
  return data;
};

router.post('/contests/:id/stages', catchAsync(async (req, res) => {
  const contest = await byId(Contest, req.params.id);
  const stage = await Stage.create({ ...stageIn(req.body), contest: contest._id });
  res.status(201).json({ success: true, data: stage });
}));

router.get('/stages/:id', catchAsync(async (req, res) => {
  const stage = await byId(Stage, req.params.id);
  const contest = await Contest.findById(stage.contest).select('title groupByAge ageMin ageMax').lean();
  const attempts = await Attempt.countDocuments({ stage: stage._id });
  res.json({ success: true, data: { ...stage.toObject(), contestTitle: contest?.title?.ky || '', groupByAge: contest?.groupByAge !== false, ageMin: contest?.ageMin || 0, ageMax: contest?.ageMax || 0, attempts } });
}));

router.put('/stages/:id', catchAsync(async (req, res) => {
  const stage = await byId(Stage, req.params.id);
  stage.set(stageIn(req.body, stage));
  await stage.save();
  // Туура жооп же упай өзгөрсө — бүткөн аракеттердин упайы кайра эсептелет
  const rescored = await svc.rescoreStage(stage);
  res.json({ success: true, data: stage, rescored });
}));

router.delete('/stages/:id', catchAsync(async (req, res) => {
  const stage = await byId(Stage, req.params.id);
  await coins.dropAttempts({ stage: stage._id });
  await stage.deleteOne();
  res.json({ success: true });
}));

// ---------- Жыйынтыктар ----------

const csv = (rows) => `﻿${rows.map((r) => r.map((v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // Excel формула инъекциясынан коргоо
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}).join(';')).join('\r\n')}`;
const fmtDuration = (ms) => {
  const s = Math.round((ms || 0) / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const phonesOf = async (rows) => {
  const ps = await Participant.find({ _id: { $in: rows.map((r) => r.participant) } }).select('phone').lean();
  const m = new Map(ps.map((p) => [String(p._id), p.phone]));
  return rows.map((r) => ({ ...r, phone: m.get(String(r.participant)) || '' }));
};

const sendResults = (res, format, filename, rows, header, line) => {
  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);
    return res.send(csv([header, ...rows.map(line)]));
  }
  return res.json({ success: true, data: rows });
};

const ageQ = (v) => {
  const a = Math.floor(Number(v));
  return a >= 1 && a <= 99 ? a : undefined;
};

router.get('/stages/:id/results', catchAsync(async (req, res) => {
  const stage = await byId(Stage, req.params.id);
  const ranked = await phonesOf(await svc.stageRanking(stage._id, { age: ageQ(req.query.age) }));
  const finishedIds = new Set(ranked.map((r) => String(r.participant)));
  // Азыр тест тапшырып жаткандар (али бүтө элек)
  const active = await Attempt.find({ stage: stage._id, status: 'active' }).populate('participant', 'firstName lastName phone').lean();
  const attempts = await Attempt.find({ stage: stage._id }).select('participant _id').lean();
  const attemptOf = new Map(attempts.map((a) => [String(a.participant), a._id]));
  const rows = ranked.map((r) => ({ ...r, attemptId: attemptOf.get(String(r.participant)) }));
  if (req.query.format === 'csv') {
    return sendResults(res, 'csv', `etap-${stage.order}`, rows,
      ['Орун', 'Аты-жөнү', 'Жашы', 'Телефон', 'Упай', 'Максимум', 'Туура', 'Убакыт'],
      (r) => [r.rank, r.name, r.age || '', `+${r.phone}`, r.score, r.maxScore, r.correctCount, fmtDuration(r.durationMs)]);
  }
  res.json({
    success: true,
    data: {
      rows,
      active: active.filter((a) => a.participant && !finishedIds.has(String(a.participant._id))).map((a) => ({
        attemptId: a._id,
        name: `${a.participant.firstName} ${a.participant.lastName}`,
        phone: a.participant.phone,
        startedAt: a.startedAt,
        deadline: a.deadline,
        answered: a.answers.length,
      })),
    },
  });
}));

router.get('/contests/:id/results', catchAsync(async (req, res) => {
  const contest = await byId(Contest, req.params.id);
  const stages = await Stage.find({ contest: contest._id }).select('_id order').sort({ order: 1, startsAt: 1 }).lean();
  const rows = await phonesOf(await svc.contestRanking(contest._id, stages.map((s) => s._id), { age: ageQ(req.query.age) }));
  // Ар бир этаптын тыйыны өз тилкесинде; тапшырбаган этап — бош
  return sendResults(res, req.query.format, 'jalpy-reyting', rows,
    ['Орун', 'Аты-жөнү', 'Жашы', 'Телефон', ...stages.map((s) => `${s.order}-этап (тыйын)`), 'Жалпы тыйын', 'Максимум', 'Убакыт'],
    (r) => [r.rank, r.name, r.age || '', `+${r.phone}`, ...stages.map((s) => r.byStage[String(s._id)]?.score ?? ''),
      r.score, r.maxScore, fmtDuration(r.durationMs)]);
}));

// Катышуучунун аракетин өчүрүү — техникалык көйгөйдөн кийин кайра тапшыруу үчүн
router.delete('/attempts/:id', catchAsync(async (req, res) => {
  const attempt = await byId(Attempt, req.params.id);
  await coins.dropAttempts({ _id: attempt._id }); // кайра тапшырса — тыйын кайра эсептелет
  res.json({ success: true });
}));

// ---------- Катышуучулар ----------

router.get('/participants', catchAsync(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 50;
  const q = str(req.query.q, 60);
  const filter = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    // "0700..." деп изделсе да табылсын (базада 996700... түрүндө сакталат)
    const digits = q.replace(/\D/g, '').replace(/^0/, '');
    filter.$or = [{ firstName: rx }, { lastName: rx }, ...(digits.length >= 3 ? [{ phone: new RegExp(digits) }] : [])];
  }
  const [rows, total] = await Promise.all([
    Participant.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Participant.countDocuments(filter),
  ]);
  const entries = await Entry.aggregate([
    { $match: { participant: { $in: rows.map((r) => r._id) } } },
    { $group: { _id: '$participant', n: { $sum: 1 } } },
  ]);
  const n = new Map(entries.map((e) => [String(e._id), e.n]));
  res.json({
    success: true,
    data: rows.map(({ tokenVersion, ...r }) => ({ ...r, age: svc.ageAt(r.birthDate), contests: n.get(String(r._id)) || 0 })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
}));

router.patch('/participants/:id', catchAsync(async (req, res, next) => {
  const p = await byId(Participant, req.params.id);
  if (req.body.firstName !== undefined) p.firstName = str(req.body.firstName, 60) || p.firstName;
  if (req.body.lastName !== undefined) p.lastName = str(req.body.lastName, 60) || p.lastName;
  if (req.body.phone !== undefined) {
    const phone = auth.normalizePhone(req.body.phone);
    if (!phone) return next(new AppError('Телефон туура эмес', 400));
    if (phone !== p.phone && (await Participant.exists({ phone }))) return next(new AppError('Бул телефон менен катышуучу бар', 409));
    p.phone = phone;
  }
  if (req.body.birthDate !== undefined) {
    const d = svc.parseBirthDate(req.body.birthDate);
    if (!d) return next(new AppError('Туулган күнү туура эмес (3–99 жаш)', 400));
    p.birthDate = d;
  }
  if (req.body.isActive !== undefined) {
    p.isActive = Boolean(req.body.isActive);
    if (!p.isActive) p.tokenVersion += 1;
  }
  await p.save();
  res.json({ success: true, data: p });
}));

// Катышуучуну биротоло өчүрүү: аккаунту, мелдештерге катталуусу, тест жыйынтыктары, тыйындары,
// Зукко иштери (сүрөттөрү Cloudinary'ден да) жана койгон лайктары. Кайра калыбына келбейт.
router.delete('/participants/:id', catchAsync(async (req, res) => {
  const p = await byId(Participant, req.params.id);
  const pid = p._id;
  // Аккаунт биринчи өчөт — ушул учурдан тартып кире албайт жана жаңы жазуу кошо албайт
  await p.deleteOne();

  const [attempts, entries, txs] = await Promise.all([
    Attempt.deleteMany({ participant: pid }),
    Entry.deleteMany({ participant: pid }),
    CoinTx.deleteMany({ participant: pid }),
  ]);

  // Зукко: башкалардын иштерине койгон лайктары — ал иштердин лайк саны азаят
  const likes = await ZukkoLike.find({ participant: pid }).select('submission').lean();
  if (likes.length) {
    await ZukkoLike.deleteMany({ participant: pid });
    const per = new Map();
    for (const l of likes) per.set(String(l.submission), (per.get(String(l.submission)) || 0) + 1);
    await ZukkoSubmission.bulkWrite([...per].map(([id, n]) => ({
      updateOne: { filter: { _id: id }, update: { $inc: { likesCount: -n } }, timestamps: false },
    })));
    await ZukkoSubmission.updateMany({ _id: { $in: [...per.keys()] }, likesCount: { $lt: 0 } }, { $set: { likesCount: 0 } }, { timestamps: false });
  }
  // Өзүнүн иштери, аларга коюлган лайктар жана сүрөттөр
  const subs = await ZukkoSubmission.find({ participant: pid }).select('photoUrl').lean();
  if (subs.length) {
    await ZukkoLike.deleteMany({ submission: { $in: subs.map((s) => s._id) } });
    await ZukkoSubmission.deleteMany({ participant: pid });
    subs.forEach((s) => s.photoUrl && upload.destroyCloud(s.photoUrl));
  }

  res.json({
    success: true,
    data: { attempts: attempts.deletedCount, entries: entries.deletedCount, coinTxs: txs.deletedCount, zukko: subs.length, likes: likes.length },
  });
}));

router.post('/participants/:id/password', catchAsync(async (req, res, next) => {
  const p = await byId(Participant, req.params.id);
  const password = String(req.body.password || '');
  if (password.length < 6) return next(new AppError('Сырсөз кеминде 6 белги', 400));
  p.password = password;
  p.tokenVersion += 1;
  await p.save();
  res.json({ success: true });
}));

// Тыйындар: тарых жана кол менен берүү/алуу (мисалы, жеңүүчүлөргө белек)
router.get('/participants/:id/coins', catchAsync(async (req, res) => {
  const p = await byId(Participant, req.params.id);
  const rows = await CoinTx.find({ participant: p._id }).sort({ createdAt: -1 }).limit(100)
    .populate('contest', 'title').populate('stage', 'title order').populate('admin', 'name').lean();
  res.json({
    success: true,
    data: {
      coins: p.coins || 0,
      history: rows.map((r) => ({
        _id: r._id,
        kind: r.kind,
        amount: r.amount,
        at: r.createdAt,
        note: r.note || '',
        contest: r.contest ? svc.pick(r.contest.title, 'ky') : '',
        stage: r.stage ? svc.pick(r.stage.title, 'ky') : '',
        admin: r.admin?.name || '',
      })),
    },
  });
}));

// Бир катышуучунун толук тарыхы: кайсы мелдештерге катталды, ар бир этапта канча тыйын,
// канча туура, канча убакытта тапшырды, кайсы орунда
router.get('/participants/:id/detail', catchAsync(async (req, res) => {
  const p = await byId(Participant, req.params.id);
  const [entries, attemptsAll] = await Promise.all([
    Entry.find({ participant: p._id }).lean(),
    Attempt.find({ participant: p._id }).select('_id contest').lean(),
  ]);
  const contestIds = [...new Set([...entries, ...attemptsAll].map((x) => String(x.contest)))];
  const [contests, stages] = await Promise.all([
    Contest.find({ _id: { $in: contestIds } }).lean(),
    Stage.find({ contest: { $in: contestIds } })
      .select('contest order title startsAt endsAt durationMinutes published questions.text questions.textUz questions.points').lean(),
  ]);
  await svc.finalizeExpired(stages.map((s) => s._id)); // убактысы бүткөн аракеттер жыйынтыкталат
  const attempts = await Attempt.find({ participant: p._id }).lean();
  const txs = await CoinTx.find({ participant: p._id, kind: 'stage' }).select('attempt amount').lean();
  const coinOf = new Map(txs.map((x) => [String(x.attempt), x.amount]));
  const attemptOf = new Map(attempts.map((a) => [String(a.stage), a]));
  const entryOf = new Map(entries.map((e) => [String(e.contest), e]));

  const out = [];
  for (const c of contests) {
    const list = stages.filter((s) => String(s.contest) === String(c._id)).sort((a, b) => a.order - b.order || a.startsAt - b.startsAt);
    const entry = entryOf.get(String(c._id));
    const age = svc.entryAge(entry, p);
    const rows = [];
    for (const s of list) {
      const a = attemptOf.get(String(s._id));
      let attempt = null;
      if (a) {
        const place = a.status === 'finished' ? await svc.rankOf(a, c) : {};
        attempt = {
          _id: a._id,
          status: a.status,
          startedAt: a.startedAt,
          finishedAt: a.finishedAt || null,
          deadline: a.deadline,
          durationMs: a.durationMs,
          score: a.score,
          maxScore: a.maxScore,
          correctCount: a.correctCount,
          total: a.questionIds.length,
          answered: a.answers.length,
          coins: coinOf.get(String(a._id)) ?? null,
          ...place,
        };
      }
      rows.push({
        _id: s._id,
        order: s.order,
        title: svc.pick(s.title, 'ky'),
        startsAt: s.startsAt,
        endsAt: s.endsAt,
        phase: svc.stagePhase(s),
        published: s.published,
        durationMinutes: s.durationMinutes,
        ...svc.questionStats(s.questions),
        attempt,
      });
    }
    const overall = rows.some((r) => r.attempt?.status === 'finished')
      ? await svc.contestRankOf(c, list.map((s) => s._id), p._id, age)
      : null;
    out.push({
      _id: c._id,
      title: svc.pick(c.title, 'ky'),
      status: c.status,
      registered: Boolean(entry),
      joinedAt: entry?.createdAt || null,
      age: age ?? null,
      groupByAge: svc.byAge(c),
      overall: overall && { rank: overall.rank, rankAge: overall.rankAge, total: overall.total, score: overall.score, maxScore: overall.maxScore, durationMs: overall.durationMs, stages: overall.stages },
      stages: rows,
    });
  }
  // Жаңы катталгандары жогоруда
  out.sort((a, b) => new Date(b.joinedAt || 0) - new Date(a.joinedAt || 0));

  const done = attempts.filter((a) => a.status === 'finished');
  const ranks = out.flatMap((c) => c.stages.map((s) => s.attempt?.rank).filter(Boolean));
  const { password, tokenVersion, ...info } = p.toObject();
  res.json({
    success: true,
    data: {
      participant: { ...info, age: svc.ageAt(p.birthDate), coins: p.coins || 0 },
      summary: {
        contests: out.filter((c) => c.registered).length,
        stagesDone: done.length,
        coinsFromStages: done.reduce((n, a) => n + (coinOf.get(String(a._id)) || 0), 0),
        bestRank: ranks.length ? Math.min(...ranks) : null,
        correct: done.reduce((n, a) => n + a.correctCount, 0),
        questions: done.reduce((n, a) => n + a.questionIds.length, 0),
        timeMs: done.reduce((n, a) => n + (a.durationMs || 0), 0),
        lastActivity: attempts.reduce((m, a) => (a.startedAt > m ? a.startedAt : m), null),
      },
      contests: out,
    },
  });
}));

// Бир аракеттин деталы: ар бир суроо, баланын жообу, туура жооп, канча тыйын жана качан жооп берди
router.get('/attempts/:id', catchAsync(async (req, res) => {
  let attempt = await byId(Attempt, req.params.id);
  const stage = await byId(Stage, attempt.stage);
  attempt = await svc.syncAttempt(attempt, stage);
  const [participant, contest] = await Promise.all([
    Participant.findById(attempt.participant).select('firstName lastName phone').lean(),
    Contest.findById(attempt.contest).select('title groupByAge').lean(),
  ]);
  const chosen = new Map(attempt.answers.map((a) => [String(a.question), a]));
  const byQ = new Map(stage.questions.map((q) => [String(q._id), q]));
  const start = attempt.startedAt.getTime();
  const place = attempt.status === 'finished' ? await svc.rankOf(attempt, contest) : {};
  res.json({
    success: true,
    data: {
      _id: attempt._id,
      participant: participant && { _id: participant._id, name: svc.nameOf(participant), phone: participant.phone },
      contest: { _id: attempt.contest, title: contest ? svc.pick(contest.title, 'ky') : '—' },
      stage: { _id: stage._id, order: stage.order, title: svc.pick(stage.title, 'ky'), durationMinutes: stage.durationMinutes, secondsPerQuestion: stage.secondsPerQuestion || 30 },
      status: attempt.status,
      startedAt: attempt.startedAt,
      finishedAt: attempt.finishedAt || null,
      deadline: attempt.deadline,
      durationMs: attempt.durationMs,
      score: attempt.score,
      maxScore: attempt.maxScore,
      correctCount: attempt.correctCount,
      age: attempt.age || null,
      ...place,
      questions: attempt.questionIds.map((qid, i) => {
        const q = byQ.get(String(qid));
        if (!q) return { n: i + 1, missing: true };
        const ans = chosen.get(String(qid));
        const right = q.options.find((o) => o.correct);
        const isRight = Boolean(ans && right && String(ans.option) === String(right._id));
        return {
          n: i + 1,
          _id: q._id,
          text: q.text,
          textUz: q.textUz || '',
          image: q.image || '',
          points: q.points,
          seconds: svc.secondsOf(stage, q),
          earned: isRight ? q.points : 0,
          right: isRight,
          chosen: ans ? String(ans.option) : null,
          atMs: ans?.at ? new Date(ans.at).getTime() - start : null,
          options: q.options.map((o) => ({ _id: o._id, text: o.text, textUz: o.textUz || '', correct: o.correct })),
        };
      }),
    },
  });
}));

router.post('/participants/:id/coins', catchAsync(async (req, res, next) => {
  const p = await byId(Participant, req.params.id);
  const amount = Math.trunc(Number(req.body.amount));
  if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 100000) return next(new AppError('Тыйын саны туура эмес', 400));
  if (amount < 0 && (p.coins || 0) + amount < 0) return next(new AppError(`Баланста ${p.coins || 0} тыйын гана бар`, 400));
  await CoinTx.create({ participant: p._id, kind: 'admin', amount, note: str(req.body.note, 200), admin: req.admin._id });
  res.json({ success: true, data: { coins: await coins.recount(p._id) } });
}));

// ---------- Админдер (башкы админ гана) ----------

router.get('/admins', auth.requireOwner, catchAsync(async (req, res) => {
  res.json({ success: true, data: (await Admin.find().sort({ createdAt: 1 })).map(adminView) });
}));

router.post('/admins', auth.requireOwner, catchAsync(async (req, res, next) => {
  const name = str(req.body.name, 80);
  const login = str(req.body.login, 40).toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !/^[a-z0-9._-]{3,40}$/.test(login)) return next(new AppError('Аты жана логин (латын тамгалар, 3+) керек', 400));
  if (password.length < 8) return next(new AppError('Сырсөз кеминде 8 белги', 400));
  if (await Admin.exists({ login })) return next(new AppError('Бул логин бош эмес', 409));
  const admin = await Admin.create({ name, login, password, role: req.body.role === 'owner' ? 'owner' : 'admin' });
  res.status(201).json({ success: true, data: adminView(admin) });
}));

router.patch('/admins/:id', auth.requireOwner, catchAsync(async (req, res, next) => {
  const admin = await byId(Admin, req.params.id);
  const self = String(admin._id) === String(req.admin._id);
  if (req.body.name) admin.name = str(req.body.name, 80);
  if (req.body.role && !self) admin.role = req.body.role === 'owner' ? 'owner' : 'admin';
  if (req.body.isActive !== undefined && !self) {
    admin.isActive = Boolean(req.body.isActive);
    admin.tokenVersion += 1;
  }
  if (req.body.password) {
    if (String(req.body.password).length < 8) return next(new AppError('Сырсөз кеминде 8 белги', 400));
    admin.password = String(req.body.password);
    admin.tokenVersion += 1;
  }
  await admin.save();
  if (self) auth.setAuthCookie(res, 'admin', admin);
  res.json({ success: true, data: adminView(admin) });
}));

router.delete('/admins/:id', auth.requireOwner, catchAsync(async (req, res, next) => {
  if (String(req.params.id) === String(req.admin._id)) return next(new AppError('Өзүңүздү өчүрө албайсыз', 400));
  const admin = await byId(Admin, req.params.id);
  await admin.deleteOne();
  res.json({ success: true });
}));

module.exports = router;
