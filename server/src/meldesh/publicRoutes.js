// Катышуучулар үчүн API: /api/meldesh/...
// Каталар `message` талаасында код түрүндө (auth_required, phone_taken...) — сайт аларды өз тилине которот.
const express = require('express');
const mongoose = require('mongoose');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const { Participant, Contest, Stage, Entry, Attempt, CoinTx } = require('./models');
const auth = require('./auth');
const svc = require('./service');
const coins = require('./coins');
const { renderCertificate } = require('./certificate');

const router = express.Router();
const loginLimiter = auth.createLimiter({ max: 8, windowMs: 15 * 60 * 1000 });
// IP боюнча: мектепте же мобилдик операторда көп бала бир IP'ден чыгат — ошондуктан чек кенен
const registerLimiter = auth.createLimiter({ max: 60, windowMs: 60 * 60 * 1000 });

const langOf = (req) => (svc.LANGS.includes(req.query.lang) ? req.query.lang : 'ky');
const meView = (p) => ({
  _id: p._id,
  firstName: p.firstName,
  lastName: p.lastName,
  phone: p.phone,
  birthDate: p.birthDate ? p.birthDate.toISOString().slice(0, 10) : null,
  age: svc.ageAt(p.birthDate),
  coins: p.coins || 0,
  createdAt: p.createdAt,
});
const ageOf = (v) => {
  const a = Math.floor(Number(v));
  return a >= 1 && a <= 99 ? a : null;
};
const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);

// ---------- Кирүү / катталуу ----------

router.post('/auth/register', catchAsync(async (req, res, next) => {
  const ip = auth.clientIp(req);
  if (registerLimiter.blocked(ip)) return next(new AppError('too_many', 429));
  const firstName = cleanName(req.body.firstName);
  const lastName = cleanName(req.body.lastName);
  const phone = auth.normalizePhone(req.body.phone);
  const password = String(req.body.password || '');
  const birthDate = svc.parseBirthDate(req.body.birthDate);
  if (!firstName || !lastName) return next(new AppError('name_required', 400));
  if (!birthDate) return next(new AppError('birthdate_required', 400));
  if (!phone) return next(new AppError('bad_phone', 400));
  if (password.length < 6 || password.length > 100) return next(new AppError('weak_password', 400));
  if (await Participant.exists({ phone })) return next(new AppError('phone_taken', 409));
  registerLimiter.hit(ip);
  const p = await Participant.create({ firstName, lastName, phone, password, birthDate });
  auth.setAuthCookie(res, 'participant', p);
  res.status(201).json({ success: true, data: meView(p) });
}));

router.post('/auth/login', catchAsync(async (req, res, next) => {
  const phone = auth.normalizePhone(req.body.phone);
  const password = String(req.body.password || '');
  if (!phone || !password) return next(new AppError('bad_credentials', 400));
  if (loginLimiter.blocked(phone)) return next(new AppError('too_many', 429));
  const p = await Participant.findOne({ phone }).select('+password');
  if (!p || !(await p.checkPassword(password))) {
    loginLimiter.hit(phone);
    return next(new AppError('bad_credentials', 401));
  }
  if (!p.isActive) return next(new AppError('blocked', 403));
  loginLimiter.reset(phone);
  auth.setAuthCookie(res, 'participant', p);
  res.json({ success: true, data: meView(p) });
}));

router.post('/auth/logout', (req, res) => {
  auth.clearAuthCookie(res, 'participant');
  res.json({ success: true });
});

router.get('/auth/me', auth.optionalParticipant, (req, res) => {
  res.json({ success: true, data: req.participant ? meView(req.participant) : null });
});

router.put('/auth/me', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const p = await Participant.findById(req.participant._id).select('+password');
  const firstName = cleanName(req.body.firstName);
  const lastName = cleanName(req.body.lastName);
  if (firstName) p.firstName = firstName;
  if (lastName) p.lastName = lastName;
  if (req.body.birthDate !== undefined) {
    const birthDate = svc.parseBirthDate(req.body.birthDate);
    if (!birthDate) return next(new AppError('birthdate_required', 400));
    p.birthDate = birthDate;
  }
  if (req.body.newPassword) {
    const next1 = String(req.body.newPassword);
    if (!(await p.checkPassword(String(req.body.currentPassword || '')))) {
      return next(new AppError('wrong_password', 400));
    }
    if (next1.length < 6 || next1.length > 100) return next(new AppError('weak_password', 400));
    p.password = next1;
    p.tokenVersion += 1;
  }
  await p.save();
  auth.setAuthCookie(res, 'participant', p); // сырсөз өзгөрсө — жаңы токен
  res.json({ success: true, data: meView(p) });
}));

// ---------- Мелдештер ----------

// Катышуучунун ар бир этаптагы абалы
// rankOpen — мелдеш толук бүттүбү: орундар ошондо гана көрсөтүлөт
const myStageStates = async (contest, stages, participant, registered, rankOpen) => {
  if (!participant) return new Map();
  const attempts = await Attempt.find({ participant: participant._id, stage: { $in: stages.map((s) => s._id) } });
  const byStage = new Map(attempts.map((a) => [String(a.stage), a]));
  const out = new Map();
  for (const stage of stages) {
    let a = byStage.get(String(stage._id));
    if (a && a.status === 'active') a = await svc.syncAttempt(a, stage);
    if (a && a.status === 'finished') {
      out.set(String(stage._id), {
        state: 'done',
        score: a.score,
        maxScore: a.maxScore,
        correctCount: a.correctCount,
        durationMs: a.durationMs,
        ...(rankOpen ? await svc.rankOf(a, contest) : {}),
      });
    } else if (a) {
      out.set(String(stage._id), { state: 'in_progress', deadline: a.deadline });
    } else {
      const el = await svc.eligibility({ stage, stages, participant, registered, contest });
      out.set(String(stage._id), el.ok ? { state: 'available' } : { state: el.reason });
    }
  }
  return out;
};

// Мелдеш толук бүттүбү: рейтинг, орундар жана жалпы сертификат ошондо гана ачылат.
// Ага чейин бала тыйын чогулта берет, бирок эч кандай орунду көрбөйт.
const contestFinished = (contest, stages) =>
  contest.status === 'archived' || (stages.length > 0 && stages.every((s) => svc.stagePhase(s) === 'ended'));
// Рейтинг качан ачылат: акыркы этап жабылганда
const rankingOpensAt = (stages) => (stages.length ? stages.reduce((m, s) => (s.endsAt > m ? s.endsAt : m), stages[0].endsAt) : null);

const contestView = async (contest, lang, participant) => {
  const stages = await svc.contestStages(contest._id);
  const entry = await svc.entryOf(contest._id, participant?._id);
  const registered = Boolean(entry);
  const finished = contestFinished(contest, stages);
  const states = await myStageStates(contest, stages, participant, registered, finished);
  const participants = await Entry.countDocuments({ contest: contest._id });
  let overall = null;
  const done = [...states.values()].filter((x) => x.state === 'done');
  if (participant && registered && done.length) {
    if (finished) {
      overall = await svc.contestRankOf(contest, stages.map((s) => s._id), participant._id, svc.entryAge(entry, participant));
      if (overall) overall = { rank: overall.rank, rankAge: overall.rankAge, score: overall.score, maxScore: overall.maxScore, total: overall.total };
    } else {
      // Мелдеш бүтө элек: чогулган тыйындар гана, орун жок
      overall = { rank: null, rankAge: null, score: done.reduce((n, x) => n + x.score, 0), maxScore: done.reduce((n, x) => n + x.maxScore, 0), total: null };
    }
  }
  return {
    ...svc.publicContest(contest, lang),
    participants,
    registered,
    myAge: registered ? svc.entryAge(entry, participant) : null,
    finished,
    rankingOpensAt: rankingOpensAt(stages),
    overall,
    stages: stages.map((s) => ({ ...svc.publicStage(s, lang), my: states.get(String(s._id)) || null })),
    serverNow: new Date(),
  };
};

router.get('/contests', auth.optionalParticipant, catchAsync(async (req, res) => {
  const lang = langOf(req);
  const contests = await Contest.find({ status: { $in: ['published', 'archived'] } }).sort({ createdAt: -1 });
  const stages = await Stage.find({ contest: { $in: contests.map((c) => c._id) }, published: true }).sort({ order: 1, startsAt: 1 });
  const counts = await Entry.aggregate([
    { $match: { contest: { $in: contests.map((c) => c._id) } } },
    { $group: { _id: '$contest', n: { $sum: 1 } } },
  ]);
  const mine = req.participant
    ? new Set((await Entry.find({ participant: req.participant._id }).select('contest')).map((e) => String(e.contest)))
    : new Set();
  const countBy = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({
    success: true,
    serverNow: new Date(),
    data: contests.map((c) => {
      const own = stages.filter((s) => String(s.contest) === String(c._id));
      return {
        ...svc.publicContest(c, lang),
        participants: countBy.get(String(c._id)) || 0,
        registered: mine.has(String(c._id)),
        stageCount: own.length,
        startsAt: own.length ? own.reduce((m, s) => (s.startsAt < m ? s.startsAt : m), own[0].startsAt) : null,
        endsAt: own.length ? own.reduce((m, s) => (s.endsAt > m ? s.endsAt : m), own[0].endsAt) : null,
        // Тескери эсеп үчүн этаптардын убактысы
        times: own.map((s) => ({ order: s.order, startsAt: s.startsAt, endsAt: s.endsAt })),
        currentStage: own.find((s) => svc.stagePhase(s) === 'open')?._id || null,
      };
    }),
  });
}));

router.get('/contests/:id', auth.optionalParticipant, catchAsync(async (req, res, next) => {
  const contest = await svc.loadContest(req.params.id);
  if (!contest) return next(new AppError('not_found', 404));
  res.json({ success: true, data: await contestView(contest, langOf(req), req.participant) });
}));

router.post('/contests/:id/join', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const contest = await svc.loadContest(req.params.id);
  if (!contest) return next(new AppError('not_found', 404));
  if (!(await svc.isRegistered(contest._id, req.participant._id))) {
    if (!(contest.registrationOpen && contest.status === 'published')) return next(new AppError('registration_closed', 400));
    const age = svc.ageAt(req.participant.birthDate);
    if (age === null) return next(new AppError('birthdate_required', 400));
    if (!svc.ageAllowed(contest, age)) return next(new AppError('age_not_allowed', 400));
    await Entry.updateOne(
      { contest: contest._id, participant: req.participant._id },
      { $setOnInsert: { contest: contest._id, participant: req.participant._id, age } },
      { upsert: true }
    );
  }
  res.json({ success: true, data: await contestView(contest, langOf(req), req.participant) });
}));

router.get('/contests/:id/ranking', auth.optionalParticipant, catchAsync(async (req, res, next) => {
  const contest = await svc.loadContest(req.params.id);
  if (!contest) return next(new AppError('not_found', 404));
  const stages = await svc.contestStages(contest._id);
  const stageIds = stages.map((s) => s._id);
  // Мелдеш бүтмөйүнчө рейтинг жабык — бала эч кимдин ордун көрбөйт
  if (!contestFinished(contest, stages)) {
    return res.json({
      success: true,
      data: { locked: true, opensAt: rankingOpensAt(stages), ages: [], groupByAge: svc.byAge(contest), total: 0, rows: [], me: null },
    });
  }
  const stageId = req.query.stage;
  const age = ageOf(req.query.age) || undefined;
  let rows;
  if (stageId && stageId !== 'overall') {
    const stage = stages.find((s) => String(s._id) === String(stageId));
    if (!stage) return next(new AppError('not_found', 404));
    rows = await svc.stageRanking(stage._id, { age });
  } else {
    rows = await svc.contestRanking(contest._id, stageIds, { age });
  }
  // Бул мелдеште жыйынтыгы бар жаштар — чыпка үчүн
  const ages = (await Attempt.distinct('age', { contest: contest._id, stage: { $in: stageIds }, status: 'finished' }))
    .filter(Boolean).sort((a, b) => a - b);
  const meId = req.participant ? String(req.participant._id) : null;
  // Ачык рейтингде: фамилиянын биринчи тамгасы гана, телефон/ID жок
  const mapped = rows.map(({ participant, name, shortName, byStage, ...r }) => ({
    ...r,
    name: shortName,
    me: meId !== null && String(participant) === meId,
  }));
  res.json({
    success: true,
    data: {
      ages,
      groupByAge: svc.byAge(contest),
      total: mapped.length,
      rows: mapped.slice(0, 300),
      me: mapped.find((r) => r.me) || null,
    },
  });
}));

router.get('/cabinet', auth.requireParticipant, catchAsync(async (req, res) => {
  const lang = langOf(req);
  const entries = await Entry.find({ participant: req.participant._id }).sort({ createdAt: -1 });
  const contests = await Contest.find({ _id: { $in: entries.map((e) => e.contest) }, status: { $ne: 'draft' } });
  const byId = new Map(contests.map((c) => [String(c._id), c]));
  const data = [];
  for (const e of entries) {
    const c = byId.get(String(e.contest));
    if (c) data.push(await contestView(c, lang, req.participant));
  }
  // Тыйын тарыхы: акыркы 50 жазуу, этаптын/мелдештин аты баланын тилинде
  const [me, txs] = await Promise.all([
    Participant.findById(req.participant._id),
    CoinTx.find({ participant: req.participant._id }).sort({ createdAt: -1 }).limit(50)
      .populate('contest', 'title').populate('stage', 'title order').lean(),
  ]);
  res.json({
    success: true,
    data: {
      me: meView(me || req.participant),
      contests: data,
      coins: {
        balance: me?.coins || 0,
        history: txs.map((x) => ({
          _id: x._id,
          kind: x.kind,
          amount: x.amount,
          at: x.createdAt,
          note: x.kind === 'admin' ? x.note || '' : '',
          contest: x.contest ? svc.pick(x.contest.title, lang) : '',
          stage: x.stage ? svc.pick(x.stage.title, lang) : '',
          stageOrder: x.stage?.order || null,
        })),
      },
    },
  });
}));

// ---------- Тыйын рейтинги (бардык мелдештер боюнча) ----------
// Бүткөн мелдештердин тыйындары гана саналат: иштеп жаткан мелдештин тыйыны ал бүткөндө кошулат,
// ошондуктан мелдеш жүрүп жатканда бул рейтингден да эч ким өз ордун биле албайт.
// Админ кол менен берген тыйындар дароо саналат. Баланын өз балансы (кабинетте) ар дайым толук.
const finishedContestIds = async () => {
  const contests = await Contest.find({ status: { $in: ['published', 'archived'] } }).select('_id status').lean();
  const stages = await Stage.find({ contest: { $in: contests.map((c) => c._id) }, published: true }).select('contest startsAt endsAt').lean();
  return contests
    .filter((c) => contestFinished(c, stages.filter((s) => String(s.contest) === String(c._id))))
    .map((c) => c._id);
};

// Тыйыны бар балдар, көбү жогоруда. Тыйыны бирдей болсо — орду да бирдей (1, 1, 3...)
router.get('/ratings/coins', auth.optionalParticipant, catchAsync(async (req, res) => {
  const age = ageOf(req.query.age);
  const finishedIds = await finishedContestIds();
  const sums = await CoinTx.aggregate([
    { $match: { $or: [{ kind: 'admin' }, { contest: { $in: finishedIds } }] } },
    { $group: { _id: '$participant', coins: { $sum: '$amount' } } },
    { $match: { coins: { $gt: 0 } } },
  ]);
  const coinsBy = new Map(sums.map((x) => [String(x._id), x.coins]));
  const people = await Participant.find({ _id: { $in: sums.map((x) => x._id) }, isActive: true })
    .select('firstName lastName birthDate createdAt').lean();
  const all = people
    .map((p) => ({ ...p, coins: coinsBy.get(String(p._id)) }))
    .sort((x, y) => y.coins - x.coins || x.createdAt - y.createdAt);
  const withAge = all.map((p) => ({ ...p, age: svc.ageAt(p.birthDate) }));
  const ages = [...new Set(withAge.map((p) => p.age).filter(Boolean))].sort((a, b) => a - b);
  const list = age ? withAge.filter((p) => p.age === age) : withAge;
  let rank = 0;
  const rows = list.map((p, i) => {
    if (i === 0 || p.coins !== list[i - 1].coins) rank = i + 1;
    return { rank, participant: p._id, name: `${p.firstName} ${p.lastName ? `${p.lastName[0]}.` : ''}`.trim(), age: p.age, coins: p.coins };
  });
  const mine = req.participant ? rows.find((r) => String(r.participant) === String(req.participant._id)) : null;
  const LIMIT = 100;
  res.json({
    success: true,
    data: {
      rows: rows.slice(0, LIMIT).map((r) => ({ ...r, me: Boolean(mine && r === mine) })),
      total: rows.length,
      limited: rows.length > LIMIT,
      ages,
      me: mine ? { rank: mine.rank, coins: mine.coins } : null,
      myAge: req.participant ? svc.ageAt(req.participant.birthDate) : null,
    },
  });
}));

// ---------- Тест ----------

const loadStage = async (id) => {
  if (!mongoose.isValidObjectId(id)) throw new AppError('not_found', 404);
  const stage = await Stage.findOne({ _id: id, published: true });
  const contest = stage && (await svc.loadContest(stage.contest));
  if (!stage || !contest) throw new AppError('not_found', 404);
  return { stage, contest };
};

// Бул аракет үчүн берилген тыйындар жана баланын азыркы жалпы тыйыны
const coinsOf = async (attempt) => {
  const [tx, p] = await Promise.all([
    CoinTx.findOne({ attempt: attempt._id }).lean(),
    Participant.findById(attempt.participant).select('coins').lean(),
  ]);
  return {
    earned: tx ? tx.amount : coins.stageCoins(attempt)?.total || 0,
    balance: p?.coins || 0,
  };
};

const attemptView = async (attempt, stage, contest, lang) => {
  const base = {
    stage: svc.publicStage(stage, lang, attempt),
    contest: { _id: contest._id, title: svc.pick(contest.title, lang) },
    status: attempt.status,
    startedAt: attempt.startedAt,
    deadline: attempt.deadline,
    serverNow: new Date(),
  };
  if (attempt.status === 'finished') {
    const stages = await svc.contestStages(contest._id);
    const rankOpen = contestFinished(contest, stages);
    return {
      ...base,
      result: {
        score: attempt.score,
        maxScore: attempt.maxScore,
        correctCount: attempt.correctCount,
        total: attempt.questionIds.length,
        durationMs: attempt.durationMs,
        ...(rankOpen ? await svc.rankOf(attempt, contest) : {}),
      },
      rankOpen,
      rankingOpensAt: rankingOpensAt(stages),
      certificates: contest.certificates !== false,
      reviewOpen: svc.reviewOpen(stage, attempt),
      coins: await coinsOf(attempt),
    };
  }
  // Катуу ырааттуулук: азыркы суроо гана жана анын бүтүү убактысы
  return {
    ...base,
    index: attempt.current || 0,
    total: attempt.questionIds.length,
    question: svc.currentQuestion(attempt, stage),
    questionEndsAt: new Date(svc.questionEndAt(stage, attempt, attempt.current || 0, attempt.questionStartedAt || attempt.startedAt)),
  };
};

router.get('/stages/:id/attempt', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const { stage, contest } = await loadStage(req.params.id);
  let attempt = await svc.syncAttempt(await Attempt.findOne({ stage: stage._id, participant: req.participant._id }), stage);
  if (!attempt) {
    const stages = await svc.contestStages(contest._id);
    const registered = await svc.isRegistered(contest._id, req.participant._id);
    const el = await svc.eligibility({ stage, stages, participant: req.participant, registered, contest });
    return res.json({
      success: true,
      data: {
        stage: svc.publicStage(stage, langOf(req)),
        contest: { _id: contest._id, title: svc.pick(contest.title, langOf(req)) },
        status: 'none',
        canStart: el.ok,
        reason: el.reason || null,
        serverNow: new Date(),
      },
    });
  }
  res.json({ success: true, data: await attemptView(attempt, stage, contest, langOf(req)) });
}));

router.post('/stages/:id/start', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const { stage, contest } = await loadStage(req.params.id);
  let attempt = await Attempt.findOne({ stage: stage._id, participant: req.participant._id });
  if (!attempt) {
    const stages = await svc.contestStages(contest._id);
    const entry = await svc.entryOf(contest._id, req.participant._id);
    const el = await svc.eligibility({ stage, stages, participant: req.participant, registered: Boolean(entry), contest });
    if (!el.ok) return next(new AppError(el.reason, 400));
    if (!stage.questions.length) return next(new AppError('no_questions', 400));
    const now = new Date();
    const seed = Math.floor(Math.random() * 2 ** 31);
    // Бала сайтты кайсы тилде ачып турса, ошол тилдин суроолору берилет жана тест бүткүчө өзгөрбөйт
    const questions = svc.questionsFor(stage, langOf(req));
    const ids = questions.map((q) => q._id);
    try {
      attempt = await Attempt.create({
        participant: req.participant._id,
        contest: contest._id,
        stage: stage._id,
        age: svc.entryAge(entry, req.participant),
        questionIds: stage.shuffleQuestions ? svc.shuffle(ids, seed) : ids,
        seed,
        startedAt: now,
        current: 0,
        questionStartedAt: now,
        // Жалпы мөөнөт = суроолордун убактысынын суммасы (+ тармак үчүн запас), этап жабылгандан ашпайт
        deadline: new Date(Math.min(
          now.getTime() + svc.totalSeconds(stage, questions) * 1000 + ids.length * svc.STEP_GRACE_MS + 5000,
          stage.endsAt.getTime(),
        )),
      });
    } catch (err) {
      if (err.code !== 11000) throw err; // эки жолу басылса — бар аракетти кайтарабыз
      attempt = await Attempt.findOne({ stage: stage._id, participant: req.participant._id });
    }
  }
  attempt = await svc.syncAttempt(attempt, stage);
  res.json({ success: true, data: await attemptView(attempt, stage, contest, langOf(req)) });
}));

// Азыркы суроого жооп берүү же убакыт бүткөндө өткөрүү (option: null). Жооп бир жолу берилет,
// андан кийин кийинки суроо ачылат — артка кайтуу жок. Жооп: тесттин жаңы абалы
const step = catchAsync(async (req, res, next) => {
  const { question } = req.body;
  const option = req.body.option || null;
  if (!mongoose.isValidObjectId(question) || (option && !mongoose.isValidObjectId(option))) return next(new AppError('bad_request', 400));
  const { stage, contest } = await loadStage(req.params.id);
  let attempt = await Attempt.findOne({ stage: stage._id, participant: req.participant._id });
  if (!attempt) return next(new AppError('not_found', 404));
  if (option) {
    const q = stage.questions.id(question);
    if (!q || !q.options.id(option)) return next(new AppError('bad_request', 400));
  }
  attempt = await svc.stepAttempt(attempt, stage, { question, option });
  res.json({ success: true, data: await attemptView(attempt, stage, contest, langOf(req)) });
});
router.post('/stages/:id/step', auth.requireParticipant, step);
router.put('/stages/:id/answer', auth.requireParticipant, step); // эски кардарлар үчүн

router.post('/stages/:id/finish', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const { stage, contest } = await loadStage(req.params.id);
  let attempt = await Attempt.findOne({ stage: stage._id, participant: req.participant._id });
  if (!attempt) return next(new AppError('not_found', 404));
  // Тестти мөөнөтүнөн мурун бүтүрүүгө болбойт: суроолор убактысы менен гана өтөт
  attempt = await svc.syncAttempt(attempt, stage);
  res.json({ success: true, data: await attemptView(attempt, stage, contest, langOf(req)) });
}));

// Этап жабылгандан кийин: туура жооптор жана өз жооптору
router.get('/stages/:id/review', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const { stage, contest } = await loadStage(req.params.id);
  let attempt = await Attempt.findOne({ stage: stage._id, participant: req.participant._id });
  if (!attempt) return next(new AppError('not_found', 404));
  // Этап жабылса — убактысы бүткөн аракет жыйынтыкталат; ачык турганда тест токтотулбайт
  if (svc.stagePhase(stage) === 'ended' || attempt.deadline < new Date()) attempt = await svc.finalize(attempt, stage);
  if (!svc.reviewOpen(stage, attempt)) return next(new AppError('review_closed', 403));
  const chosen = new Map(attempt.answers.map((a) => [String(a.question), String(a.option)]));
  const byId = new Map(stage.questions.map((q) => [String(q._id), q]));
  const lang = langOf(req);
  res.json({
    success: true,
    data: {
      stage: svc.publicStage(stage, lang, attempt),
      contest: { _id: contest._id, title: svc.pick(contest.title, lang) },
      result: { score: attempt.score, maxScore: attempt.maxScore, correctCount: attempt.correctCount, total: attempt.questionIds.length, durationMs: attempt.durationMs },
      questions: attempt.questionIds.map((qid) => byId.get(String(qid))).filter(Boolean).map((q) => ({
        _id: q._id,
        text: q.text,
        textUz: q.textUz || '',
        image: q.image || '',
        points: q.points,
        chosen: chosen.get(String(q._id)) || null,
        options: q.options.map((o) => ({ _id: o._id, text: o.text, textUz: o.textUz || '', correct: o.correct })),
      })),
    },
  });
}));

// ---------- Сертификат / диплом (PDF) ----------

const siteUrl = (req) => `${req.hostname.endsWith('localhost') ? 'http' : 'https'}://${req.hostname}`;
const sendCertificate = (res, data, filename) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}.pdf"`);
  renderCertificate(data, res);
};

// Этап бүткөндөн кийин — ушул этап боюнча
router.get('/stages/:id/certificate', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const { stage, contest } = await loadStage(req.params.id);
  if (contest.certificates === false) return next(new AppError('certificate_closed', 403));
  if (svc.stagePhase(stage) !== 'ended') return next(new AppError('certificate_later', 403));
  let attempt = await Attempt.findOne({ stage: stage._id, participant: req.participant._id });
  if (!attempt) return next(new AppError('not_found', 404));
  attempt = await svc.finalize(attempt, stage);
  const lang = langOf(req);
  // Мелдеш бүтө элек болсо — орунсуз сертификат (топтогон тыйыны менен); бүткөндө — орду менен
  const rankOpen = contestFinished(contest, await svc.contestStages(contest._id));
  const { rank, rankAge } = rankOpen ? await svc.rankOf(attempt, contest) : { rank: null, rankAge: null };
  sendCertificate(res, {
    lang,
    name: svc.nameOf(req.participant),
    age: attempt.age || null,
    contest: svc.pick(contest.title, lang),
    stage: svc.pick(stage.title, lang),
    rank,
    rankAge,
    score: attempt.score,
    maxScore: attempt.maxScore,
    date: stage.endsAt,
    url: siteUrl(req),
  }, `meldesh-${stage.order}`);
}));

// Мелдеш толук бүткөндөн кийин — жалпы жыйынтык боюнча
router.get('/contests/:id/certificate', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const contest = await svc.loadContest(req.params.id);
  if (!contest) return next(new AppError('not_found', 404));
  if (contest.certificates === false) return next(new AppError('certificate_closed', 403));
  const stages = await svc.contestStages(contest._id);
  if (!contestFinished(contest, stages)) return next(new AppError('certificate_later', 403));
  const age = svc.entryAge(await svc.entryOf(contest._id, req.participant._id), req.participant);
  const mine = await svc.contestRankOf(contest, stages.map((s) => s._id), req.participant._id, age);
  if (!mine) return next(new AppError('not_found', 404));
  const lang = langOf(req);
  const last = stages.reduce((m, s) => (s.endsAt > m ? s.endsAt : m), stages[0]?.endsAt || new Date());
  sendCertificate(res, {
    lang,
    name: svc.nameOf(req.participant),
    age,
    contest: svc.pick(contest.title, lang),
    stage: null,
    rank: mine.rank,
    rankAge: mine.rankAge,
    score: mine.score,
    maxScore: mine.maxScore,
    date: last,
    url: siteUrl(req),
  }, 'meldesh-sertifikat');
}));

module.exports = router;
