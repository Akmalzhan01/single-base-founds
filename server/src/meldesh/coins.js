// Тыйындар: бала ар бир этапка катышкан сайын чогултат.
// Эреже бир жерде гана — сайт да ушул сандарды /cabinet аркылуу алат.
const mongoose = require('mongoose');
const { Participant, Attempt, CoinTx } = require('./models');

const RULES = {
  base: 10, // этапты бүтүргөнү үчүн (жок дегенде бир суроого жооп бериши керек)
  perCorrect: 2, // ар бир туура жооп
  perfect: 20, // баарына туура жооп берсе — кошумча
};

// Аракет үчүн канча тыйын: { base, correct, correctCount, perfect, total }
const stageCoins = (attempt) => {
  if (!attempt || attempt.status !== 'finished') return null;
  const answered = (attempt.answers?.length || 0) > 0;
  const base = answered ? RULES.base : 0;
  const correct = (attempt.correctCount || 0) * RULES.perCorrect;
  const perfect = attempt.maxScore > 0 && attempt.score >= attempt.maxScore ? RULES.perfect : 0;
  return { base, correct, correctCount: attempt.correctCount || 0, perfect, total: base + correct + perfect };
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
    parts: { base: parts.base, correct: parts.correct, correctCount: parts.correctCount, perfect: parts.perfect },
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

// Тыйын системасы киргенге чейин бүткөн аракеттер үчүн да тыйын берилет (бир жолу, коркунучсуз)
const backfill = async () => {
  const have = await CoinTx.distinct('attempt', { kind: 'stage' });
  const missing = await Attempt.find({ status: 'finished', _id: { $nin: have } })
    .select('participant contest stage status answers score maxScore correctCount').lean();
  if (!missing.length) return 0;
  for (const a of missing) await awardStage(a, { skipRecount: true });
  await Promise.all([...new Set(missing.map((a) => String(a.participant)))].map(recount));
  return missing.length;
};

module.exports = { RULES, stageCoins, recount, awardStage, dropAttempts, backfill };
