// Мелдештин кирүү системасы: катышуучулар жана админдер — өзүнчө cookie, өзүнчө токен түрү.
// Cookie'лер домен көрсөтүлбөй коюлат, ошондуктан meldesh.karavan-ihlas.com'дон башка жакка кетпейт.
const jwt = require('jsonwebtoken');
const catchAsync = require('../utils/catchAsync');
const AppError = require('../utils/appError');
const { Participant, Admin } = require('./models');

// days — акыркы киргенден кийин канча күн кирген бойдон калат. Refresh token жок:
// колдонуучу сайтка кирип турса, cookie күнүнө бир жолу өзү жаңыланат (sliding session),
// ошондуктан бала кайра-кайра сырсөз терип отурбайт. Админ 7 күн кирбесе гана чыгып калат.
const KINDS = {
  participant: { cookie: 'meldesh_token', typ: 'meldesh-p', Model: Participant, days: 365 },
  admin: { cookie: 'meldesh_admin', typ: 'meldesh-a', Model: Admin, days: 7 },
};
const RENEW_AFTER_S = 24 * 60 * 60;

const setAuthCookie = (res, kind, doc) => {
  const k = KINDS[kind];
  const token = jwt.sign({ id: doc._id, typ: k.typ, v: doc.tokenVersion || 0 }, process.env.JWT_SECRET, {
    expiresIn: `${k.days}d`,
  });
  res.cookie(k.cookie, token, {
    httpOnly: true,
    secure: process.env.COOKIE_SECURE === 'true',
    sameSite: 'lax',
    path: '/',
    maxAge: k.days * 24 * 60 * 60 * 1000,
  });
};

const clearAuthCookie = (res, kind) => {
  res.cookie(KINDS[kind].cookie, '', { httpOnly: true, path: '/', expires: new Date(0) });
};

// Токенди текшерип, документти кайтарат (же null). res берилсе, эскирген токенди жаңылайт
const readUser = async (req, kind, res) => {
  const k = KINDS[kind];
  const token = req.cookies?.[k.cookie];
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  if (payload.typ !== k.typ) return null;
  const doc = await k.Model.findById(payload.id);
  if (!doc || !doc.isActive || (doc.tokenVersion || 0) !== (payload.v || 0)) return null;
  if (res && !res.headersSent && Date.now() / 1000 - (payload.iat || 0) > RENEW_AFTER_S) setAuthCookie(res, kind, doc);
  return doc;
};

const requireParticipant = catchAsync(async (req, res, next) => {
  const user = await readUser(req, 'participant', res);
  if (!user) return next(new AppError('auth_required', 401));
  req.participant = user;
  next();
});

// Кирген болсо req.participant коюлат, болбосо улантат
const optionalParticipant = catchAsync(async (req, res, next) => {
  req.participant = await readUser(req, 'participant', res);
  next();
});

const requireAdmin = catchAsync(async (req, res, next) => {
  const admin = await readUser(req, 'admin', res);
  if (!admin) return next(new AppError('Кириңиз', 401));
  req.admin = admin;
  next();
});

const requireOwner = (req, res, next) => {
  if (req.admin?.role !== 'owner') return next(new AppError('Бул аракет башкы админге гана уруксат', 403));
  next();
};

// Телефонду сандарга келтирет: "0555 12-34-56" → "996555123456"
const normalizePhone = (raw) => {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10 && d.startsWith('0')) d = `996${d.slice(1)}`;
  else if (d.length === 9) d = `996${d}`;
  return d.length >= 10 && d.length <= 15 ? d : null;
};

// Жөнөкөй чектөөчү: бир ачкыч менен `max` ийгиликсиз аракеттен кийин `windowMs` бөгөт
const createLimiter = ({ max, windowMs }) => {
  const hits = new Map();
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  }, windowMs);
  sweep.unref?.();
  return {
    blocked(key) {
      const h = hits.get(key);
      return Boolean(h && h.until > Date.now() && h.count >= max);
    },
    hit(key) {
      const now = Date.now();
      const h = hits.get(key);
      if (!h || h.until < now) hits.set(key, { count: 1, until: now + windowMs });
      else h.count += 1;
    },
    reset(key) { hits.delete(key); },
  };
};

// nginx X-Real-IP коёт (кардардын өзүнүн маанисин алмаштырат)
const clientIp = (req) => String(req.headers['x-real-ip'] || req.ip || '');

module.exports = {
  setAuthCookie,
  clearAuthCookie,
  readUser,
  requireParticipant,
  optionalParticipant,
  requireAdmin,
  requireOwner,
  normalizePhone,
  createLimiter,
  clientIp,
};
