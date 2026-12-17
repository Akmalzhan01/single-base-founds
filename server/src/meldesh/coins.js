// Тыйындар: бала ар бир этапка катышкан сайын чогултат.
// Тыйын саны суроолордон: ар бир суроого канча тыйын экенин админ белгилейт.
const mongoose = require('mongoose');
const { Participant, Attempt, CoinTx } = require('./models');

// Ар бир суроонун тыйынын админ өзү белгилейт (Stage.questions[].points).
// Бала туура жооп берген суроолордун тыйындары кошулат — бул этаптын упайы (attempt.score) менен бирдей.
// Рейтинг да ушул тыйындар боюнча.
const stageCoins = (attempt) => {
  if (!attempt || attempt.status !== 'finished') return null;
  return { total: Math.round(attempt.score || 0), correctCount: attempt.correctCount || 0 };
};

// Баланс ар дайым журналдан кайра эсептелет — эч качан "жылып" кетпейт
const recount = async (participantId) => {
  const [row] = await CoinTx.aggregate([
    { $match: { participant: new mongoose.Types.ObjectId(String(participantId)) } },
    { $group: { _id: null, sum: { $sum: '$amount' } } },
  ]);
  const coins = row?.sum || 0;
  await Participant.updateOne({ _id: participantId }, { $set: { coins } });
  return coins;
};

// Этап үчүн тыйын жазуу. Кайталап чакырса коркунучу жок: бир аракетке бир жазуу,
// админ суроону оңдоп упай өзгөрсө — сумма да жаңыланат
const awardStage = async (attempt, { skipRecount = false } = {}) => {
  const parts = stageCoins(attempt);
  if (!parts) return null;
  const set = {
    participant: attempt.participant,
    kind: 'stage',
    amount: parts.total,
    contest: attempt.contest,
    stage: attempt.stage,
    parts: { correctCount: parts.correctCount },
  };
  try {
    await CoinTx.updateOne({ attempt: attempt._id }, { $set: set }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err; // эки суроо бир убакта келсе — экинчиси жөн гана жаңылайт
    await CoinTx.updateOne({ attempt: attempt._id }, { $set: set });
  }
  if (!skipRecount) await recount(attempt.participant);
  return parts;
};

// Аракеттерди өчүрүү (админ): алардын тыйындары да кетет
const dropAttempts = async (filter) => {
  const rows = await Attempt.find(filter).select('_id participant').lean();
  if (!rows.length) return 0;
  const ids = rows.map((r) => r._id);
  await CoinTx.deleteMany({ attempt: { $in: ids } });
  await Attempt.deleteMany({ _id: { $in: ids } });
  await Promise.all([...new Set(rows.map((r) => String(r.participant)))].map(recount));
  return rows.length;
};

// Сервер ачылганда: журналды аракеттер менен шайкеш кылат — тыйыны жок же эски эреже менен
// эсептелген аракеттер оңдолот (кайталап иштесе коркунучу жок)
const backfill = async () => {
  const txs = await CoinTx.find({ kind: 'stage' }).select('attempt amount').lean();
  const have = new Map(txs.map((x) => [String(x.attempt), x.amount]));
  const attempts = await Attempt.find({ status: 'finished' })
    .select('participant contest stage status score maxScore correctCount').lean();
  const stale = attempts.filter((a) => have.get(String(a._id)) !== stageCoins(a).total);
  if (!stale.length) return 0;
  for (const a of stale) await awardStage(a, { skipRecount: true });
  await Promise.all([...new Set(stale.map((a) => String(a.participant)))].map(recount));
  return stale.length;
};

module.exports = { stageCoins, recount, awardStage, dropAttempts, backfill };
