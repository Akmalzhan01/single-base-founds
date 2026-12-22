// «Зукко» API: /api/meldesh/zukko/... (катышуучулар) жана /api/meldesh/zukko/admin/... (админ)
//  - Бала журналдагы боёмону боёп, сүрөтүн жүктөйт жана сандын тапшырмаларына жооп берет.
//  - Админ иштерди көрөт: кабыл алуу / журналга / четке кагуу, эркин жоопторду текшерет.
//  - Кабыл алынган боёмолор сандын галереясына чыгат: аты жана жашы менен гана, лайк басса болот.
// Катышуучуга каталар код түрүндө (сайт которот), админге — кыргызча текст.
const express = require('express');
const mongoose = require('mongoose');
const catchAsync = require('../../utils/catchAsync');
const AppError = require('../../utils/appError');
const auth = require('../auth');
const svc = require('../service');
const upload = require('../upload');
const markers = require('./markers');
const { ZukkoIssue, ZukkoSubmission, ZukkoLike } = require('./models');

const router = express.Router();
// Бир бала саатына 20 жолудан ашык жөнөтө албайт (Cloudinary'ге ашыкча жүктөө болбосун)
const submitLimiter = auth.createLimiter({ max: 20, windowMs: 60 * 60 * 1000 });

const VISIBLE = ['accepted', 'featured']; // галереяда көрүнгөн иштер
const STATUSES = ['new', 'accepted', 'rejected', 'featured'];
const PAGE_GALLERY = 24;
const PAGE_ADMIN = 30;

const isId = (id) => mongoose.isValidObjectId(id);
const str = (v, max = 4000) => String(v ?? '').trim().slice(0, max);
const imageUrl = (v) => { const u = str(v, 1000); return /^https?:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; };
const pageOf = (v) => Math.min(1000, Math.max(1, parseInt(v, 10) || 1));
const isOpen = (i) => i.status === 'published' && (!i.deadline || new Date(i.deadline) > new Date());
const shortName = (p) => (p ? String(p.firstName || '').trim().split(/\s+/)[0] : '');
// Сыр сөздү салыштыруу: кичине тамга, ё→е, тамга жана сандан башкасы алынат.
// «Билимдон!», «би-лим дон», «БИЛИМДОН» — баары бирдей
const normWord = (v) => String(v ?? '').toLowerCase().replace(/ё/g, 'е').replace(/[^\p{L}\p{N}]/gu, '');
const isWordRight = (text, task) => Boolean(normWord(task.answer)) && normWord(text) === normWord(task.answer);
const same = (a, b) => String(a) === String(b);

// Катышуучуга: туура жооптор ЖОК
const publicIssue = (i) => ({
  _id: i._id,
  number: i.number,
  title: i.title,
  description: i.description,
  coverUrl: i.coverUrl,
  coloringUrl: i.coloringUrl,
  coloringEnabled: i.coloringEnabled,
  status: i.status,
  deadline: i.deadline,
  isOpen: isOpen(i),
  markersRequired: Boolean(i.markersRequired),
  tasks: i.tasks.map((t) => ({
    _id: t._id,
    type: t.type,
    question: t.question,
    options: t.type === 'choice' ? t.options : [],
    ...(t.type === 'word' ? { maxAttempts: t.maxAttempts || 5 } : {}), // туура сөз (answer) берилбейт
  })),
});

// Сыр сөздү нечанчы болуп тапканы (четке кагылгандар эсепке кирбейт)
const placeOf = async (issueId, taskId, at) => 1 + await ZukkoSubmission.countDocuments({
  issue: issueId,
  status: { $ne: 'rejected' },
  answers: { $elemMatch: { taskId, isCorrect: true, correctAt: { $lt: at } } },
});
const wordPlaces = async (s, issue) => {
  if (!s || s.status === 'rejected') return {};
  const out = {};
  for (const t of issue.tasks.filter((x) => x.type === 'word')) {
    const a = s.answers.find((x) => same(x.taskId, t._id));
    if (a?.isCorrect && a.correctAt) out[String(t._id)] = await placeOf(issue._id, t._id, a.correctAt);
  }
  return out;
};

// Баланын өз иши. Кабыл алуу ачык турганда туура/ката көрсөтүлбөйт (тандап-тандап табып албасын),
// жабылгандан кийин — кайсы жооп туура болгону ачылат
// Сыр сөз (word) — башкача: натыйжасы ошол замат айтылат, андыктан isCorrect жана калган аракеттер дайыма көрүнөт
const myView = (s, issue, places = {}) => {
  if (!s) return null;
  const reveal = !isOpen(issue);
  const words = new Map(issue.tasks.filter((t) => t.type === 'word').map((t) => [String(t._id), t]));
  return {
    _id: s._id,
    photoUrl: s.photoUrl,
    status: s.status,
    likesCount: s.likesCount || 0,
    updatedAt: s.updatedAt,
    answers: s.answers.map((a) => {
      const w = words.get(String(a.taskId));
      if (w) {
        return {
          taskId: a.taskId,
          text: a.isCorrect ? a.text : '',
          isCorrect: a.isCorrect,
          attemptsLeft: a.isCorrect ? 0 : Math.max(0, (w.maxAttempts || 5) - (a.attempts || 0)),
          place: places[String(a.taskId)] || null,
        };
      }
      return {
        taskId: a.taskId,
        choiceIndex: a.choiceIndex,
        text: a.text,
        ...(reveal ? { isCorrect: a.isCorrect } : {}),
      };
    }),
    ...(reveal ? {
      score: s.score,
      correct: Object.fromEntries(issue.tasks.filter((t) => t.type === 'choice' && t.correctIndex !== null).map((t) => [String(t._id), t.correctIndex])),
    } : {}),
  };
};

const loadPublicIssue = async (id) => {
  if (!isId(id)) throw new AppError('not_found', 404);
  const issue = await ZukkoIssue.findOne({ _id: id, status: { $in: ['published', 'closed'] } });
  if (!issue) throw new AppError('not_found', 404);
  return issue;
};

// Баланын жоопторун тапшырмалар менен салыштырып тазалайт; choice — ошол замат текшерилет.
// Сыр сөз (word) бул жерде өткөрүлүп жиберилет — ал өзүнчө /word/:taskId аркылуу жөнөтүлөт.
// correctAt: мурда да ушул эле туура жооп болсо — эски убакыт калат (кайра жөнөтүү ордун жылдырбайт)
const cleanAnswers = (issue, raw, prev) => {
  const out = [];
  const now = new Date();
  for (const task of issue.tasks) {
    if (task.type === 'word') continue;
    const a = raw.find((x) => x && String(x.taskId) === String(task._id));
    if (!a) continue;
    if (task.type === 'choice') {
      const idx = Number.isInteger(a.choiceIndex) ? a.choiceIndex : null;
      if (idx === null || idx < 0 || idx >= task.options.length) continue;
      const isCorrect = task.correctIndex === null ? null : idx === task.correctIndex;
      const old = prev?.answers.find((x) => same(x.taskId, task._id));
      const correctAt = isCorrect ? (old?.isCorrect && old.choiceIndex === idx && old.correctAt ? old.correctAt : now) : null;
      out.push({ taskId: task._id, choiceIndex: idx, text: '', isCorrect, correctAt });
    } else {
      const text = str(a.text, 2000);
      if (text) out.push({ taskId: task._id, choiceIndex: null, text, isCorrect: null });
    }
  }
  return out;
};
const scoreOf = (answers) => answers.filter((a) => a.isCorrect === true).length;

// ---------- Катышуучулар ----------

router.get('/issues', catchAsync(async (req, res) => {
  const list = await ZukkoIssue.find({ status: { $in: ['published', 'closed'] } }).sort({ number: -1 });
  res.json({ success: true, data: list.map(publicIssue) });
}));

router.get('/issues/:id', auth.optionalParticipant, catchAsync(async (req, res) => {
  const issue = await loadPublicIssue(req.params.id);
  const mine = req.participant && (await ZukkoSubmission.findOne({ issue: issue._id, participant: req.participant._id }));
  res.json({ success: true, data: { ...publicIssue(issue), my: myView(mine, issue, await wordPlaces(mine, issue)) } });
}));

router.get('/issues/:id/my', auth.requireParticipant, catchAsync(async (req, res) => {
  const issue = await loadPublicIssue(req.params.id);
  const mine = await ZukkoSubmission.findOne({ issue: issue._id, participant: req.participant._id });
  res.json({ success: true, data: myView(mine, issue, await wordPlaces(mine, issue)) });
}));

// Ишти жөнөтүү же жаңылоо. multipart: photo (файл, милдеттүү эмес), answers (JSON: [{taskId, choiceIndex, text}])
// Кайра жөнөтсө — иш жаңыланат жана кайра текшерүүгө түшөт
router.post('/issues/:id/submit', auth.requireParticipant, upload.photo, catchAsync(async (req, res, next) => {
  const issue = await loadPublicIssue(req.params.id);
  if (!isOpen(issue)) return next(new AppError('zukko_closed', 400));
  if (req.file && !issue.coloringEnabled) return next(new AppError('zukko_no_coloring', 400));
  let raw;
  try {
    raw = JSON.parse(req.body.answers || '[]');
  } catch {
    return next(new AppError('bad_request', 400));
  }
  const pid = req.participant._id;
  const prev = await ZukkoSubmission.findOne({ issue: issue._id, participant: pid });
  const answers = cleanAnswers(issue, Array.isArray(raw) ? raw : [], prev);
  if (!req.file && !answers.length && !prev) return next(new AppError('zukko_empty', 400));

  const key = String(pid);
  if (submitLimiter.blocked(key)) return next(new AppError('zukko_too_many', 429));
  submitLimiter.hit(key);

  // Сыр сөздөрдүн жооптору сакталат (алар бул жерден өзгөрбөйт)
  const wordIds = new Set(issue.tasks.filter((t) => t.type === 'word').map((t) => String(t._id)));
  const keptWords = (prev?.answers || []).filter((a) => wordIds.has(String(a.taskId)));
  const set = { status: 'new', answers: answers.length || !prev ? [...answers, ...keptWords] : prev.answers };
  set.score = scoreOf(set.answers);
  if (req.file) {
    // Бурчтардагы белгилер табылса — сүрөт тегизделип, барак боюнча кесилет
    let fixed = null;
    try {
      fixed = await markers.processColoring(req.file.buffer, issue.number);
    } catch (err) {
      console.error('[zukko] markers:', err.message);
    }
    if (issue.markersRequired && !fixed?.ok) {
      // Башка сандын боёмосу: «wrong_issue:4» — сайт номерди билдирүүгө коёт
      if (fixed?.reason === 'wrong_issue') return next(new AppError(`wrong_issue:${fixed.otherIssue}`, 400));
      return next(new AppError(fixed?.reason === 'bad_image' ? 'photo_unreadable' : 'markers_not_found', 400));
    }
    const file = fixed?.ok ? { buffer: fixed.image } : req.file;
    set.photoUrl = await upload.toCloud(file, { folder: 'meldesh/zukko', width: 1600 });
    // Жаңы сүрөт — эски сүрөттүн лайктары кетет
    if (prev) {
      await ZukkoLike.deleteMany({ submission: prev._id });
      set.likesCount = 0;
    }
  }
  const save = () => ZukkoSubmission.findOneAndUpdate(
    { issue: issue._id, participant: pid },
    { $set: set, $setOnInsert: { issue: issue._id, participant: pid } },
    { new: true, upsert: true, runValidators: true },
  );
  let sub;
  try {
    sub = await save();
  } catch (err) {
    if (err.code !== 11000) throw err;
    sub = await save(); // эки жолу басылса — экинчиси бар ишти жаңылайт
  }
  // Эски сүрөт Cloudinary'де калбасын
  if (set.photoUrl && prev?.photoUrl && prev.photoUrl !== set.photoUrl) upload.destroyCloud(prev.photoUrl);
  res.json({ success: true, data: myView(sub, issue, await wordPlaces(sub, issue)) });
}));

// Сыр сөздү текшерүү: { text } → { correct, attemptsLeft, place }
//  Туура — жооп бекитилет, кайра жөнөтүүгө болбойт; ката — калган аракеттер саны.
//  Аракет атомардык эсептелет: бир убакта көп суроо жөнөтүп чектөөнү айланып өтүүгө болбойт.
router.post('/issues/:id/word/:taskId', auth.requireParticipant, catchAsync(async (req, res, next) => {
  const issue = await loadPublicIssue(req.params.id);
  if (!isOpen(issue)) return next(new AppError('zukko_closed', 400));
  const task = issue.tasks.find((t) => t.type === 'word' && same(t._id, req.params.taskId));
  if (!task) return next(new AppError('not_found', 404));
  const text = str(req.body?.text, 200);
  if (!normWord(text)) return next(new AppError('zukko_word_empty', 400));
  const pid = req.participant._id;
  const max = task.maxAttempts || 5;

  const ensure = () => ZukkoSubmission.findOneAndUpdate(
    { issue: issue._id, participant: pid },
    { $setOnInsert: { issue: issue._id, participant: pid, answers: [], status: 'new' } },
    { new: true, upsert: true },
  );
  let sub;
  try {
    sub = await ensure();
  } catch (err) {
    if (err.code !== 11000) throw err;
    sub = await ensure();
  }
  await ZukkoSubmission.updateOne(
    { _id: sub._id, 'answers.taskId': { $ne: task._id } },
    { $push: { answers: { taskId: task._id, choiceIndex: null, text: '', isCorrect: null, correctAt: null, attempts: 0 } } },
    { timestamps: false },
  );
  const took = await ZukkoSubmission.findOneAndUpdate(
    { _id: sub._id, answers: { $elemMatch: { taskId: task._id, attempts: { $lt: max }, isCorrect: { $ne: true } } } },
    { $inc: { 'answers.$.attempts': 1 } },
    { new: true, timestamps: false },
  );
  if (!took) {
    const cur = await ZukkoSubmission.findById(sub._id).lean();
    const a = cur?.answers.find((x) => same(x.taskId, task._id));
    return next(new AppError(a?.isCorrect ? 'zukko_word_solved' : 'zukko_no_attempts', 400));
  }
  const used = took.answers.find((x) => same(x.taskId, task._id)).attempts;
  const correct = isWordRight(text, task);
  const at = new Date();
  await ZukkoSubmission.updateOne(
    { _id: sub._id, answers: { $elemMatch: { taskId: task._id, isCorrect: { $ne: true } } } },
    { $set: { 'answers.$.text': text, 'answers.$.isCorrect': correct, 'answers.$.correctAt': correct ? at : null } },
    { timestamps: false },
  );
  const fresh = await ZukkoSubmission.findById(sub._id);
  const score = scoreOf(fresh.answers);
  if (score !== fresh.score) await ZukkoSubmission.updateOne({ _id: sub._id }, { $set: { score } }, { timestamps: false });
  const mine = fresh.answers.find((x) => same(x.taskId, task._id));
  res.json({
    success: true,
    data: {
      correct,
      attemptsLeft: correct ? 0 : Math.max(0, max - used),
      place: correct && mine?.correctAt && fresh.status !== 'rejected' ? await placeOf(issue._id, task._id, mine.correctAt) : null,
    },
  });
}));

// ---------- Жеңүүчүлөр ----------
// ТОП-10: ар бир сыр сөздү биринчи тапкан 10 бала (четке кагылгандан башкасы), тапкан убакыт боюнча.
// ТОП-3: эң көп лайк алган кабыл алынган боёмолор; бирдей болсо — ким мурда жөнөткөн.
// full — админ үчүн: толук аты, телефону жана туура сөз (жеңүүчүлөр менен байланышуу үчүн)
const PERSON = 'firstName lastName phone birthDate';
const person = (p, full) => ({
  name: shortName(p),
  age: svc.ageAt(p?.birthDate),
  ...(full ? { fullName: svc.nameOf(p), phone: p?.phone || '' } : {}),
});
const leadersOf = async (issue, full = false) => {
  const word = await Promise.all(issue.tasks.filter((t) => t.type === 'word').map(async (t) => {
    const match = { issue: issue._id, status: { $ne: 'rejected' }, answers: { $elemMatch: { taskId: t._id, isCorrect: true, correctAt: { $ne: null } } } };
    const [totalCorrect, rows] = await Promise.all([
      ZukkoSubmission.countDocuments(match),
      ZukkoSubmission.aggregate([
        { $match: match },
        { $unwind: '$answers' },
        { $match: { 'answers.taskId': t._id, 'answers.isCorrect': true } },
        { $sort: { 'answers.correctAt': 1, _id: 1 } },
        { $limit: 10 },
        { $project: { participant: 1, at: '$answers.correctAt' } },
      ]),
    ]);
    await ZukkoSubmission.populate(rows, { path: 'participant', select: PERSON });
    return {
      taskId: t._id,
      question: t.question,
      totalCorrect,
      ...(full ? { answer: t.answer } : {}),
      top: rows.map((r, i) => ({ place: i + 1, at: r.at, ...person(r.participant, full), ...(full ? { submissionId: r._id } : {}) })),
    };
  }));
  const liked = await ZukkoSubmission.find({ issue: issue._id, status: { $in: VISIBLE }, photoUrl: { $ne: '' }, likesCount: { $gt: 0 } })
    .sort({ likesCount: -1, updatedAt: 1, _id: 1 }).limit(3).populate('participant', PERSON).lean();
  return {
    word,
    likes: liked.map((s, i) => ({ place: i + 1, photoUrl: s.photoUrl, likesCount: s.likesCount, submissionId: s._id, ...person(s.participant, full) })),
  };
};

router.get('/issues/:id/leaders', catchAsync(async (req, res) => {
  const issue = await loadPublicIssue(req.params.id);
  res.json({ success: true, data: await leadersOf(issue) });
}));

// ---------- Бурчтагы белгилер (дизайнер үчүн) ----------
// Ар бир сандын өз 4 белгиси бар. Жашыруун эмес — админкадан жөнөкөй шилтеме менен жүктөлөт.
const POS = ['sol-ustu', 'ong-ustu', 'ong-asty', 'sol-asty'];
const svgOut = (res, name, body) => {
  res.set('Content-Type', 'image/svg+xml; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${name}"`);
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(body);
};
const markerNo = (v) => {
  const n = Math.floor(Number(v));
  return n >= 1 && n <= 100000 ? n : null;
};

// Үлгү барак (A4): /markers/5.svg
router.get('/markers/:n.svg', (req, res, next) => {
  const n = markerNo(req.params.n);
  if (!n) return next(new AppError('not_found', 404));
  svgOut(res, `zukko-${n}-shablon-a4.svg`, markers.templateSvg(n));
});

// Бир белги: /markers/5/0.svg (0 — сол үстү, 1 — оң үстү, 2 — оң асты, 3 — сол асты)
router.get('/markers/:n/:pos.svg', (req, res, next) => {
  const n = markerNo(req.params.n);
  const pos = Number(req.params.pos);
  if (!n || ![0, 1, 2, 3].includes(pos)) return next(new AppError('not_found', 404));
  const id = markers.idsForIssue(n)[pos];
  svgOut(res, `zukko-${n}-belgi-${id}-${POS[pos]}.svg`, markers.markerFileSvg(id));
});

// ---------- Галерея жана лайктар ----------
// Админ кабыл алган (accepted / featured) жана сүрөтү бар иштер гана.
// Бала аты жана жашы менен гана көрүнөт — фамилия жана телефон жок.

router.get('/issues/:id/gallery', auth.optionalParticipant, catchAsync(async (req, res) => {
  const issue = await loadPublicIssue(req.params.id);
  const page = pageOf(req.query.page);
  const q = { issue: issue._id, status: { $in: VISIBLE }, photoUrl: { $ne: '' } };
  const sort = req.query.sort === 'new' ? { updatedAt: -1, _id: -1 } : { likesCount: -1, updatedAt: -1, _id: -1 };
  const [items, total] = await Promise.all([
    ZukkoSubmission.find(q).sort(sort).skip((page - 1) * PAGE_GALLERY).limit(PAGE_GALLERY)
      .populate('participant', 'firstName birthDate').lean(),
    ZukkoSubmission.countDocuments(q),
  ]);
  const me = req.participant?._id;
  const liked = me
    ? new Set((await ZukkoLike.find({ participant: me, submission: { $in: items.map((s) => s._id) } }).select('submission').lean())
      .map((l) => String(l.submission)))
    : new Set();
  res.json({
    success: true,
    data: {
      items: items.map((s) => ({
        _id: s._id,
        photoUrl: s.photoUrl,
        likesCount: s.likesCount || 0,
        featured: s.status === 'featured',
        author: { name: shortName(s.participant), age: svc.ageAt(s.participant?.birthDate) },
        liked: liked.has(String(s._id)),
        mine: Boolean(me && String(s.participant?._id) === String(me)),
      })),
      total,
      page,
      pages: Math.ceil(total / PAGE_GALLERY),
    },
  });
}));

// Бул сандын кайсы иштерине лайк басканым
router.get('/issues/:id/gallery/my-likes', auth.requireParticipant, catchAsync(async (req, res) => {
  const issue = await loadPublicIssue(req.params.id);
  const ids = await ZukkoSubmission.find({ issue: issue._id }).distinct('_id');
  const likes = await ZukkoLike.find({ participant: req.participant._id, submission: { $in: ids } }).select('submission').lean();
  res.json({ success: true, data: likes.map((l) => l.submission) });
}));

// Лайк басуу / алып салуу
router.post('/submissions/:id/like', auth.requireParticipant, catchAsync(async (req, res, next) => {
  if (!isId(req.params.id)) return next(new AppError('not_found', 404));
  const sub = await ZukkoSubmission.findOne({ _id: req.params.id, status: { $in: VISIBLE }, photoUrl: { $ne: '' } });
  if (!sub) return next(new AppError('not_found', 404));
  const pid = req.participant._id;
  if (String(sub.participant) === String(pid)) return next(new AppError('zukko_own_like', 400));
  const removed = await ZukkoLike.findOneAndDelete({ submission: sub._id, participant: pid });
  let liked = false;
  if (!removed) {
    try {
      await ZukkoLike.create({ submission: sub._id, participant: pid });
    } catch (err) {
      if (err.code !== 11000) throw err; // эки жолу басылды — лайк бар
    }
    liked = true;
  }
  const likesCount = await ZukkoLike.countDocuments({ submission: sub._id });
  await ZukkoSubmission.updateOne({ _id: sub._id }, { $set: { likesCount } }, { timestamps: false });
  res.json({ success: true, data: { liked, likesCount } });
}));

// ---------- Админ ----------

const admin = express.Router();
admin.use(auth.requireAdmin);

const byId = async (Model, id) => {
  if (!isId(id)) throw new AppError('Табылган жок', 404);
  const doc = await Model.findById(id);
  if (!doc) throw new AppError('Табылган жок', 404);
  return doc;
};

// Сандын маалыматын текшерет. Бар тапшырмалардын _id'лери сакталат — балдардын жооптору аларга байланган
const issueIn = (body, existing) => {
  const number = Math.floor(Number(body.number));
  if (!(number >= 1 && number <= 100000)) throw new AppError('Сандын номерин жазыңыз (1, 2, 3 …)', 400);
  const title = str(body.title, 200);
  if (!title) throw new AppError('Сандын аталышын жазыңыз', 400);
  let deadline = null;
  if (body.deadline) {
    deadline = new Date(body.deadline);
    if (Number.isNaN(deadline.getTime())) throw new AppError('Мөөнөт туура эмес', 400);
  }
  const known = new Set((existing?.tasks || []).map((t) => String(t._id)));
  const tasks = (Array.isArray(body.tasks) ? body.tasks : []).slice(0, 100).map((t, i) => {
    const type = ['text', 'word'].includes(t.type) ? t.type : 'choice';
    const question = str(t.question, 2000);
    if (!question) throw new AppError(`${i + 1}-тапшырманын суроосу бош`, 400);
    const out = { ...(t._id && known.has(String(t._id)) ? { _id: t._id } : {}), type, question, options: [], correctIndex: null, answer: '', maxAttempts: 5 };
    if (type === 'word') {
      out.answer = str(t.answer, 200);
      if (!normWord(out.answer)) throw new AppError(`${i + 1}-тапшырмада туура сөздү жазыңыз`, 400);
      const n = Math.floor(Number(t.maxAttempts));
      out.maxAttempts = n >= 1 && n <= 20 ? n : 5;
    }
    if (type === 'choice') {
      out.options = (Array.isArray(t.options) ? t.options : []).map((o) => str(o, 500)).filter(Boolean);
      if (out.options.length < 2) throw new AppError(`${i + 1}-тапшырмада кеминде 2 вариант болушу керек`, 400);
      if (out.options.length > 10) throw new AppError(`${i + 1}-тапшырмада 10дон ашык вариант`, 400);
      const ci = Number.isInteger(t.correctIndex) ? t.correctIndex : null;
      out.correctIndex = ci !== null && ci >= 0 && ci < out.options.length ? ci : null;
    }
    return out;
  });
  return {
    number,
    title,
    description: str(body.description, 4000),
    coverUrl: imageUrl(body.coverUrl),
    coloringUrl: imageUrl(body.coloringUrl),
    coloringEnabled: body.coloringEnabled !== false,
    status: ['draft', 'published', 'closed'].includes(body.status) ? body.status : 'draft',
    deadline,
    markersRequired: body.markersRequired === true,
    tasks,
  };
};

// Туура жооп (вариант же сыр сөз) өзгөрсө — бул сандын бардык иштери кайра текшерилет.
// Мурда да туура болгон жооптун убактысы (correctAt) өзгөрбөйт — ТОП-10дагы орун сакталат
const rescore = async (issue) => {
  const byTask = new Map(issue.tasks.map((t) => [String(t._id), t]));
  const subs = await ZukkoSubmission.find({ issue: issue._id });
  await Promise.all(subs.map(async (s) => {
    let changed = false;
    s.answers = s.answers.filter((a) => byTask.has(String(a.taskId))); // өчүрүлгөн тапшырманын жообу кетет
    for (const a of s.answers) {
      const t = byTask.get(String(a.taskId));
      let v;
      if (t.type === 'choice') v = t.correctIndex === null ? null : a.choiceIndex === t.correctIndex;
      else if (t.type === 'word') v = a.text ? isWordRight(a.text, t) : a.isCorrect;
      else continue;
      // Ката болуп калса да убактысы сакталат: туура жооп кайра калыбына келсе, ТОП-10дагы орду жоголбойт
      const at = v === true ? (a.correctAt || (t.type === 'word' ? new Date() : s.updatedAt)) : a.correctAt || null;
      if (a.isCorrect !== v || String(a.correctAt) !== String(at)) { a.isCorrect = v; a.correctAt = at; changed = true; }
    }
    const score = scoreOf(s.answers);
    if (changed || score !== s.score || s.isModified('answers')) {
      s.score = score;
      s.markModified('answers');
      await s.save({ timestamps: false });
    }
  }));
};

admin.get('/issues', catchAsync(async (req, res) => {
  const [list, counts] = await Promise.all([
    ZukkoIssue.find().sort({ number: -1 }).lean(),
    ZukkoSubmission.aggregate([{ $group: {
      _id: '$issue',
      total: { $sum: 1 },
      fresh: { $sum: { $cond: [{ $eq: ['$status', 'new'] }, 1, 0] } },
    } }]),
  ]);
  const byIssue = new Map(counts.map((c) => [String(c._id), c]));
  res.json({
    success: true,
    data: list.map((i) => ({
      _id: i._id, number: i.number, title: i.title, coverUrl: i.coverUrl, status: i.status, deadline: i.deadline,
      tasks: i.tasks.length, coloringEnabled: i.coloringEnabled, isOpen: isOpen(i),
      submissions: { total: byIssue.get(String(i._id))?.total || 0, fresh: byIssue.get(String(i._id))?.fresh || 0 },
    })),
  });
}));

admin.get('/issues/:id', catchAsync(async (req, res) => {
  const issue = await byId(ZukkoIssue, req.params.id);
  const submissions = await ZukkoSubmission.countDocuments({ issue: issue._id });
  res.json({ success: true, data: { ...issue.toObject(), submissions } });
}));

admin.post('/issues', catchAsync(async (req, res) => {
  const issue = await ZukkoIssue.create(issueIn(req.body));
  res.status(201).json({ success: true, data: issue });
}));

admin.put('/issues/:id', catchAsync(async (req, res) => {
  const issue = await byId(ZukkoIssue, req.params.id);
  issue.set(issueIn(req.body, issue));
  await issue.save();
  await rescore(issue);
  res.json({ success: true, data: issue });
}));

admin.delete('/issues/:id', catchAsync(async (req, res, next) => {
  const issue = await byId(ZukkoIssue, req.params.id);
  if (await ZukkoSubmission.exists({ issue: issue._id })) {
    return next(new AppError('Бул санга иштер келген. Өчүрүүнүн ордуна абалын «Жабык» кылыңыз', 400));
  }
  await issue.deleteOne();
  res.json({ success: true });
}));

// Балдардын иштери: ?issue=&status=&page=
admin.get('/submissions', catchAsync(async (req, res) => {
  const q = {};
  if (isId(req.query.issue)) q.issue = req.query.issue;
  if (STATUSES.includes(req.query.status)) q.status = req.query.status;
  const page = pageOf(req.query.page);
  const [items, total, counts] = await Promise.all([
    ZukkoSubmission.find(q).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * PAGE_ADMIN).limit(PAGE_ADMIN)
      .populate('participant', 'firstName lastName phone birthDate')
      .populate('issue', 'number title tasks')
      .lean(),
    ZukkoSubmission.countDocuments(q),
    ZukkoSubmission.aggregate([{ $match: q.issue ? { issue: new mongoose.Types.ObjectId(String(q.issue)) } : {} }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  res.json({
    success: true,
    data: {
      items: items.map((s) => ({
        _id: s._id,
        status: s.status,
        photoUrl: s.photoUrl,
        answers: s.answers,
        score: s.score,
        adminNote: s.adminNote,
        likesCount: s.likesCount || 0,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
        participant: s.participant && {
          _id: s.participant._id,
          name: svc.nameOf(s.participant),
          phone: s.participant.phone,
          age: svc.ageAt(s.participant.birthDate),
        },
        issue: s.issue && { _id: s.issue._id, number: s.issue.number, title: s.issue.title, tasks: s.issue.tasks },
      })),
      total,
      page,
      pages: Math.ceil(total / PAGE_ADMIN),
      counts: Object.fromEntries(counts.map((c) => [c._id, c.n])),
    },
  });
}));

// Абалын, белгисин өзгөртүү же эркин жоопторду текшерүү: { status?, adminNote?, marks?: { [taskId]: true|false|null } }
admin.patch('/submissions/:id', catchAsync(async (req, res, next) => {
  const sub = await byId(ZukkoSubmission, req.params.id);
  const { status, adminNote, marks } = req.body || {};
  if (status !== undefined) {
    if (!STATUSES.includes(status)) return next(new AppError('Абалы туура эмес', 400));
    sub.status = status;
  }
  if (typeof adminNote === 'string') sub.adminNote = adminNote.trim().slice(0, 1000);
  if (marks && typeof marks === 'object') {
    for (const a of sub.answers) {
      const m = marks[String(a.taskId)];
      if (m === true || m === false || m === null) {
        // Админ «Туура» десе — убактысы иш жөнөтүлгөн убакыт (мурда туура болсо — эскиси калат)
        a.correctAt = m === true ? (a.isCorrect === true && a.correctAt ? a.correctAt : sub.updatedAt) : null;
        a.isCorrect = m;
      }
    }
    sub.markModified('answers');
  }
  sub.score = scoreOf(sub.answers);
  // Админдин текшерүүсү баланын иши жаңыланган убакытты өзгөртпөйт
  await sub.save({ timestamps: false });
  res.json({ success: true, data: { _id: sub._id, status: sub.status, adminNote: sub.adminNote, answers: sub.answers, score: sub.score } });
}));

// Ишти биротоло өчүрүү: иш, ага басылган лайктар жана Cloudinary'деги сүрөт. Кайра калыбына келбейт.
// Өчүрүлгөндөн кийин бала ишин кайра жөнөтө алат
admin.delete('/submissions/:id', catchAsync(async (req, res) => {
  const sub = await byId(ZukkoSubmission, req.params.id);
  await ZukkoLike.deleteMany({ submission: sub._id });
  await sub.deleteOne();
  if (sub.photoUrl) await upload.destroyCloud(sub.photoUrl);
  res.json({ success: true });
}));

// Жеңүүчүлөр (толук аты, телефону, туура сөз)
admin.get('/issues/:id/leaders', catchAsync(async (req, res) => {
  const issue = await byId(ZukkoIssue, req.params.id);
  res.json({ success: true, data: await leadersOf(issue, true) });
}));

router.use('/admin', admin);

module.exports = router;
