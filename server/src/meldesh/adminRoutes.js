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

router.get('/stats', catchAsync(async (req, res) => {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [participants, newParticipants, contests, attempts, attemptsToday, openStages] = await Promise.all([
    Participant.countDocuments(),
    Participant.countDocuments({ createdAt: { $gte: dayAgo } }),
    Contest.countDocuments({ status: 'published' }),
    Attempt.countDocuments({ status: 'finished' }),
    Attempt.countDocuments({ startedAt: { $gte: dayAgo } }),
    Stage.find({ published: true, startsAt: { $lte: new Date() }, endsAt: { $gte: new Date() } })
      .populate('contest', 'title').select('title contest startsAt endsAt').lean(),
  ]);
  res.json({ success: true, data: { participants, newParticipants, contests, attempts, attemptsToday, openStages } });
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
        questionCount: questions.length,
        maxScore: questions.reduce((m, q) => m + q.points, 0),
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
    durationMinutes: Math.min(600, Math.max(1, Math.floor(Number(body.durationMinutes) || 30))),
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
    data.questions = body.questions.slice(0, 500).map((q, i) => {
      const options = (Array.isArray(q.options) ? q.options : [])
        .map((o) => ({ ...keepId(o._id), text: str(o.text, 1000), correct: Boolean(o.correct) }))
        .filter((o) => o.text);
      if (!str(q.text)) throw new AppError(`${i + 1}-суроонун тексти бош`, 400);
      if (options.length < 2) throw new AppError(`${i + 1}-суроодо кеминде 2 жооп болушу керек`, 400);
      if (options.length > 10) throw new AppError(`${i + 1}-суроодо 10дон ашык жооп`, 400);
      if (!options.some((o) => o.correct)) throw new AppError(`${i + 1}-суроодо туура жооп белгиленген эмес`, 400);
      const points = Number(q.points);
      return { ...keepId(q._id), text: str(q.text, 4000), image: imageUrl(q.image), points: Number.isFinite(points) ? Math.min(10000, Math.max(0, Math.round(points))) : 1, options };
    });
  }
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
  const stages = await Stage.find({ contest: contest._id }).select('_id').lean();
  const rows = await phonesOf(await svc.contestRanking(contest._id, stages.map((s) => s._id), { age: ageQ(req.query.age) }));
  return sendResults(res, req.query.format, 'jalpy-reyting', rows,
    ['Орун', 'Аты-жөнү', 'Жашы', 'Телефон', 'Упай', 'Максимум', 'Этаптар', 'Убакыт'],
    (r) => [r.rank, r.name, r.age || '', `+${r.phone}`, r.score, r.maxScore, r.stages, fmtDuration(r.durationMs)]);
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
      .select('contest order title startsAt endsAt durationMinutes published questions._id questions.points').lean(),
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
        questionCount: s.questions.length,
        maxScore: s.questions.reduce((n, q) => n + (q.points || 0), 0),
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
  if (attempt.status === 'active' && attempt.deadline < new Date()) attempt = await svc.finalize(attempt, stage);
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
      stage: { _id: stage._id, order: stage.order, title: svc.pick(stage.title, 'ky'), durationMinutes: stage.durationMinutes },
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
          image: q.image || '',
          points: q.points,
          earned: isRight ? q.points : 0,
          right: isRight,
          chosen: ans ? String(ans.option) : null,
          atMs: ans?.at ? new Date(ans.at).getTime() - start : null,
          options: q.options.map((o) => ({ _id: o._id, text: o.text, correct: o.correct })),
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
