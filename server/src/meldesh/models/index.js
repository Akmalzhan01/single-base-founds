// Мелдеш (meldesh-test.karavan-ihlas.com) — балдар үчүн онлайн тест-мелдештердин маалымат модели.
// Бардык коллекциялар `meldesh_` префикси менен — FundsDB'нин коллекцияларынан өзүнчө.
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const { Schema } = mongoose;
const { ObjectId } = Schema.Types;

// Эки тилдүү текст: кыргызча милдеттүү, өзбекчеси (кирилл) бош болсо кыргызчасы көрсөтүлөт
const i18n = (required = false) => ({
  ky: { type: String, trim: true, default: '', required, maxlength: 20000 },
  uz: { type: String, trim: true, default: '', maxlength: 20000 },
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
  birthDate: Date, // туулган күнү — жашы ушундан эсептелет
  password: { type: String, required: true, select: false },
  isActive: { type: Boolean, default: true },
  // Сырсөз өзгөргөндө эски токендер жараксыз болот
  tokenVersion: { type: Number, default: 0 },
  // Тыйындардын жалпы саны — CoinTx журналынын суммасы (coins.recount ар дайым ошондон эсептейт)
  coins: { type: Number, default: 0 },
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
  // Ар бир мелдешке ар башка жаш: 0 — чек жок. Катталганда текшерилет
  ageMin: { type: Number, default: 0, min: 0, max: 99 },
  ageMax: { type: Number, default: 0, min: 0, max: 99 },
  // Жаштар өзүнчө ранжирленет: орун, кийинки этапка өтүү жана сертификат — ар бир жаштын ичинде
  groupByAge: { type: Boolean, default: true },
  certificates: { type: Boolean, default: true },
}, { timestamps: true });

// Суроо жана жооптор эки тилде: text — кыргызча, textUz — өзбекча (кирилл).
// Бирөө гана толтурулса, экинчи тилде да ошол көрсөтүлөт (бирөө милдеттүү — adminRoutes.stageIn)
const optionSchema = new Schema({
  text: { type: String, trim: true, default: '', maxlength: 1000 },
  textUz: { type: String, trim: true, default: '', maxlength: 1000 },
  correct: { type: Boolean, default: false },
});

const questionSchema = new Schema({
  text: { type: String, trim: true, default: '', maxlength: 4000 },
  textUz: { type: String, trim: true, default: '', maxlength: 4000 },
  image: { type: String, trim: true, default: '' },
  points: { type: Number, default: 1, min: 0, max: 10000 }, // туура жооп үчүн тыйын (админ белгилейт)
  seconds: { type: Number, default: 0, min: 0, max: 600 }, // бул суроого убакыт (сек); 0 — этаптын жалпы убактысы
  options: { type: [optionSchema], validate: [(v) => v.length >= 2 && v.length <= 10, '2–10 жооп болушу керек'] },
});

const stageSchema = new Schema({
  contest: { type: ObjectId, ref: 'MeldeshContest', required: true, index: true },
  order: { type: Number, default: 1 },
  title: i18n(true),
  description: i18n(),
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true },
  durationMinutes: { type: Number, default: 30, min: 1, max: 600 }, // суроолордун убактысынан автоматтык эсептелет
  // Ар бир суроого берилген убакыт (сек). Убакыт бүтсө — кийинки суроого өтөт
  secondsPerQuestion: { type: Number, default: 30, min: 5, max: 600 },
  questions: [questionSchema],
  shuffleQuestions: { type: Boolean, default: true },
  shuffleOptions: { type: Boolean, default: true },
  // Бул этаптан кийинки этапка канча адам өтөт. 0 — чектөө жок (катталгандардын баары)
  advanceTop: { type: Number, default: 0, min: 0 },
  // Катышуучу туура жоопторду качан көрөт: finish — тестти бүтүрөөр замат (Google Form сыяктуу),
  // end — этап жабылгандан кийин, never — көрсөтүлбөйт
  // Эски талаа: азыр жооптор дайыма этап жабылгандан кийин ачылат (service.reviewOpen)
  answersMode: { type: String, enum: ['finish', 'end', 'never'], default: 'end' },
  published: { type: Boolean, default: false },
}, { timestamps: true });

const entrySchema = new Schema({
  contest: { type: ObjectId, ref: 'MeldeshContest', required: true },
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true, index: true },
  age: Number, // катталган учурдагы жашы — мелдеш бою ушул жаш тобунда калат
}, { timestamps: true });
entrySchema.index({ contest: 1, participant: 1 }, { unique: true });

const answerSchema = new Schema({
  question: { type: ObjectId, required: true },
  option: { type: ObjectId, required: true },
  at: Date, // жоопту качан берди (акыркы жолу өзгөрткөн убакыт) — админ көрөт
}, { _id: false });

const attemptSchema = new Schema({
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true },
  contest: { type: ObjectId, ref: 'MeldeshContest', required: true, index: true },
  stage: { type: ObjectId, ref: 'MeldeshStage', required: true },
  age: Number, // катышуучунун жаш тобу (Entry.age)
  questionIds: [ObjectId], // катышуучуга көрсөтүлгөн тартипте
  // Суроолор катуу ырааттуулукта: бала азыркы суроону гана көрөт, артка кайта албайт
  current: { type: Number, default: 0 }, // азыркы суроонун индекси (questionIds ичинде)
  questionStartedAt: Date, // азыркы суроо качан ачылды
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
attemptSchema.index({ stage: 1, status: 1, age: 1, score: -1, durationMs: 1 });

// Тыйын журналы: ар бир кирүү/чыгуу өзүнчө жазылат.
// stage — этапты бүтүргөндө автоматтык (бир аракетке бир гана жазуу), admin — админ кол менен берген/алган
const coinTxSchema = new Schema({
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true },
  kind: { type: String, enum: ['stage', 'admin'], required: true },
  amount: { type: Number, required: true },
  attempt: { type: ObjectId, ref: 'MeldeshAttempt' },
  contest: { type: ObjectId, ref: 'MeldeshContest' },
  stage: { type: ObjectId, ref: 'MeldeshStage' },
  parts: { base: Number, correct: Number, correctCount: Number, perfect: Number },
  note: { type: String, trim: true, default: '', maxlength: 200 },
  admin: { type: ObjectId, ref: 'MeldeshAdmin' },
}, { timestamps: true });
coinTxSchema.index({ participant: 1, createdAt: -1 });
coinTxSchema.index({ attempt: 1 }, { unique: true, partialFilterExpression: { attempt: { $exists: true } } });

module.exports = {
  Participant: mongoose.model('MeldeshParticipant', participantSchema, 'meldesh_participants'),
  Admin: mongoose.model('MeldeshAdmin', adminSchema, 'meldesh_admins'),
  Contest: mongoose.model('MeldeshContest', contestSchema, 'meldesh_contests'),
  Stage: mongoose.model('MeldeshStage', stageSchema, 'meldesh_stages'),
  Entry: mongoose.model('MeldeshEntry', entrySchema, 'meldesh_entries'),
  Attempt: mongoose.model('MeldeshAttempt', attemptSchema, 'meldesh_attempts'),
  CoinTx: mongoose.model('MeldeshCoinTx', coinTxSchema, 'meldesh_coin_txs'),
};
