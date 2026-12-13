// Мелдеш (meldesh-test.karavan-ihlas.com) — балдар үчүн онлайн тест-мелдештердин маалымат модели.
// Бардык коллекциялар `meldesh_` префикси менен — FundsDB'нин коллекцияларынан өзүнчө.
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { Schema } = mongoose;
const { ObjectId } = Schema.Types;

// Үч тилдүү текст: кыргызча милдеттүү, орусча/англисче бош болсо кыргызчасы көрсөтүлөт
const i18n = (required = false) => ({
  ky: { type: String, trim: true, default: '', required, maxlength: 20000 },
  ru: { type: String, trim: true, default: '', maxlength: 20000 },
  en: { type: String, trim: true, default: '', maxlength: 20000 },
});

const withPassword = (schema) => {
  schema.pre('save', async function hashPassword() {
    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 12);
  });
  schema.methods.checkPassword = function checkPassword(candidate) {
    return bcrypt.compare(candidate, this.password);
  };
};

// Катышуучу
const participantSchema = new Schema({
  firstName: { type: String, required: true, trim: true, maxlength: 60 },
  lastName: { type: String, required: true, trim: true, maxlength: 60 },
  phone: { type: String, required: true, unique: true }, // сандар гана: 996555123456
  grade: { type: Number, min: 1, max: 11 }, // класс (1–11)
  password: { type: String, required: true, select: false },
  isActive: { type: Boolean, default: true },
  // Сырсөз өзгөргөндө эски токендер жараксыз болот
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true });
withPassword(participantSchema);

// Мелдештин админи (meldesh.../admin)
const adminSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  login: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 40 },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['owner', 'admin'], default: 'admin' }, // owner — админдерди башкарат
  isActive: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 },
}, { timestamps: true });
withPassword(adminSchema);

const contestSchema = new Schema({
  title: i18n(true),
  description: i18n(),
  image: { type: String, trim: true, default: '' },
  // draft — көрүнбөйт; published — сайтта; archived — сайтта, бирок катталуу жабык
  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  registrationOpen: { type: Boolean, default: true },
  // Класстар өзүнчө ранжирленет: орун, кийинки этапка өтүү жана сертификат — ар бир класстын ичинде
  groupByGrade: { type: Boolean, default: true },
  certificates: { type: Boolean, default: true },
}, { timestamps: true });

const optionSchema = new Schema({
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  correct: { type: Boolean, default: false },
});

const questionSchema = new Schema({
  text: { type: String, required: true, trim: true, maxlength: 4000 },
  image: { type: String, trim: true, default: '' },
  points: { type: Number, default: 1, min: 0, max: 100 },
  options: { type: [optionSchema], validate: [(v) => v.length >= 2 && v.length <= 10, '2–10 жооп болушу керек'] },
});

const stageSchema = new Schema({
  contest: { type: ObjectId, ref: 'MeldeshContest', required: true, index: true },
  order: { type: Number, default: 1 },
  title: i18n(true),
  description: i18n(),
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  durationMinutes: { type: Number, default: 30, min: 1, max: 600 },
  questions: [questionSchema],
  shuffleQuestions: { type: Boolean, default: true },
  shuffleOptions: { type: Boolean, default: true },
  // Бул этаптан кийинки этапка канча адам өтөт. 0 — чектөө жок (катталгандардын баары)
  advanceTop: { type: Number, default: 0, min: 0 },
  // Этап бүткөндөн кийин катышуучулар туура жоопторду көрө алат
  showAnswers: { type: Boolean, default: true },
  published: { type: Boolean, default: false },
}, { timestamps: true });

const entrySchema = new Schema({
  contest: { type: ObjectId, ref: 'MeldeshContest', required: true },
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true, index: true },
}, { timestamps: true });
entrySchema.index({ contest: 1, participant: 1 }, { unique: true });

const answerSchema = new Schema({
  question: { type: ObjectId, required: true },
  option: { type: ObjectId, required: true },
}, { _id: false });

const attemptSchema = new Schema({
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true },
  contest: { type: ObjectId, ref: 'MeldeshContest', required: true, index: true },
  stage: { type: ObjectId, ref: 'MeldeshStage', required: true },
  grade: Number, // катышуучунун классы тест башталган учурда
  questionIds: [ObjectId], // катышуучуга көрсөтүлгөн тартипте
  seed: { type: Number, default: 0 }, // жооптордун тартибин аралаштыруу үчүн
  answers: [answerSchema],
  startedAt: { type: Date, required: true },
  deadline: { type: Date, required: true },
  finishedAt: Date,
  status: { type: String, enum: ['active', 'finished'], default: 'active' },
  score: { type: Number, default: 0 },
  maxScore: { type: Number, default: 0 },
  correctCount: { type: Number, default: 0 },
  durationMs: { type: Number, default: 0 },
}, { timestamps: true });
attemptSchema.index({ stage: 1, participant: 1 }, { unique: true });
attemptSchema.index({ stage: 1, status: 1, grade: 1, score: -1, durationMs: 1 });

module.exports = {
  Participant: mongoose.model('MeldeshParticipant', participantSchema, 'meldesh_participants'),
  Admin: mongoose.model('MeldeshAdmin', adminSchema, 'meldesh_admins'),
  Contest: mongoose.model('MeldeshContest', contestSchema, 'meldesh_contests'),
  Stage: mongoose.model('MeldeshStage', stageSchema, 'meldesh_stages'),
  Entry: mongoose.model('MeldeshEntry', entrySchema, 'meldesh_entries'),
  Attempt: mongoose.model('MeldeshAttempt', attemptSchema, 'meldesh_attempts'),
};
