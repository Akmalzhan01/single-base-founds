// «Зукко» — балдар үчүн айлык журнал. Сан (ZukkoIssue), баланын иши (ZukkoSubmission), лайк (ZukkoLike)
const mongoose = require('mongoose');

const { Schema } = mongoose;
const { ObjectId } = Schema.Types;

// Сандын тапшырмасы:
//  choice — варианттуу суроо, туура жообу бар (автоматтык текшерилет)
//  text   — эркин жооп (админ текшерет)
//  word   — сыр сөз (табышмак): бала сөздү жазат, сайт ошол замат текшерет, аракет саны чектелген
const taskSchema = new Schema({
  type: { type: String, enum: ['choice', 'text', 'word'], required: true },
  question: { type: String, required: true, trim: true, maxlength: 2000 },
  options: [{ type: String, trim: true, maxlength: 500 }], // choice үчүн гана
  correctIndex: { type: Number, default: null }, // choice үчүн; null — админ текшерет
  answer: { type: String, trim: true, default: '', maxlength: 200 }, // word: туура сөз (балага эч качан берилбейт)
  maxAttempts: { type: Number, default: 5, min: 1, max: 20 }, // word: канча жолу аракет кылса болот
});

const issueSchema = new Schema({
  number: { type: Number, required: true, min: 1 }, // №1, №2 ...
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true, default: '', maxlength: 4000 },
  coverUrl: { type: String, default: '' },
  // Боёмонун өзү: журналы жок бала жүктөп алып, басып чыгара алат
  coloringUrl: { type: String, default: '' },
  coloringEnabled: { type: Boolean, default: true }, // боёмонун сүрөтү кабыл алынабы
  tasks: [taskSchema],
  status: { type: String, enum: ['draft', 'published', 'closed'], default: 'draft' },
  deadline: { type: Date, default: null }, // ушул убакыттан кийин кабыл алуу жабык
  // Боёмонун бурчтарындагы 4 белгини (ArUco) талап кылуу: белгисиз сүрөт кабыл алынбайт
  markersRequired: { type: Boolean, default: false },
}, { timestamps: true });
issueSchema.index({ status: 1, number: -1 });

const answerSchema = new Schema({
  taskId: { type: ObjectId, required: true },
  choiceIndex: { type: Number, default: null },
  text: { type: String, default: '', maxlength: 2000 },
  isCorrect: { type: Boolean, default: null }, // null — админ али текшере элек
  correctAt: { type: Date, default: null }, // туура жооп качан берилди (ТОП-10 ушундан)
  attempts: { type: Number, default: 0 }, // word: канча жолу аракет кылды
}, { _id: false });

const submissionSchema = new Schema({
  issue: { type: ObjectId, ref: 'MeldeshZukkoIssue', required: true, index: true },
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true, index: true },
  photoUrl: { type: String, default: '' }, // боёмонун сүрөтү
  answers: [answerSchema],
  score: { type: Number, default: 0 }, // туура жооптор саны
  // new — текшерилүүдө, accepted — кабыл алынды, featured — журналга, rejected — четке кагылды
  status: { type: String, enum: ['new', 'accepted', 'rejected', 'featured'], default: 'new' },
  adminNote: { type: String, default: '', maxlength: 1000 }, // админдин ички белгиси (балага көрүнбөйт)
  likesCount: { type: Number, default: 0 },
}, { timestamps: true });
// Бир бала — бир санга бир иш (кайра жөнөтсө жаңыланат)
submissionSchema.index({ issue: 1, participant: 1 }, { unique: true });
submissionSchema.index({ issue: 1, status: 1, likesCount: -1 });
submissionSchema.index({ issue: 1, 'answers.taskId': 1, 'answers.correctAt': 1 });

// Бир катышуучу — бир ишке бир лайк
const likeSchema = new Schema({
  submission: { type: ObjectId, ref: 'MeldeshZukkoSubmission', required: true },
  participant: { type: ObjectId, ref: 'MeldeshParticipant', required: true },
}, { timestamps: true });
likeSchema.index({ submission: 1, participant: 1 }, { unique: true });
likeSchema.index({ participant: 1 });

module.exports = {
  ZukkoIssue: mongoose.model('MeldeshZukkoIssue', issueSchema, 'meldesh_zukko_issues'),
  ZukkoSubmission: mongoose.model('MeldeshZukkoSubmission', submissionSchema, 'meldesh_zukko_submissions'),
  ZukkoLike: mongoose.model('MeldeshZukkoLike', likeSchema, 'meldesh_zukko_likes'),
};
