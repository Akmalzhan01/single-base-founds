// Мелдештин сертификаты/дипломы (PDF, A4 туурасынан).
// 1–3-орун — «Диплом» (медаль менен), калгандарга — катышканы үчүн «Сертификат» (упайы менен).
const path = require('path');
const PDFDocument = require('pdfkit');

const FONT = path.join(__dirname, '../assets/fonts/arial.ttf');
const FONT_BOLD = path.join(__dirname, '../assets/fonts/arialbd.ttf');

const C = {
  felt: '#009746',
  feltInk: '#007A38',
  pine: '#0C3D25',
  saffron: '#E9AB3C',
  saffronDark: '#B9781A',
  muted: '#4F6257',
  wool: '#F5F7F2',
  sky: '#3B82C4',
};

const KY_MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const fmtDate = (d, lang) => {
  const x = new Date(d);
  if (lang === 'ky') return `${x.getFullYear()}-ж. ${x.getDate()}-${KY_MONTHS[x.getMonth()]}`;
  return new Intl.DateTimeFormat(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(x);
};
const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const T = {
  ky: {
    diploma: 'ДИПЛОМ',
    cert: 'СЕРТИФИКАТ',
    awarded: 'ыйгарылат',
    grade: (g) => `${g}-класстын окуучусу`,
    place: 'орун',
    scope: (g) => (g ? ` ${g}-класстар арасында` : ''),
    stageWin: ({ contest, stage, rank, g }) => `«${contest}» мелдешинин «${stage}» этабында${T.ky.scope(g)} ${rank}-орунду ээлегени үчүн`,
    stageCert: ({ contest, stage, score, max }) => `«${contest}» мелдешинин «${stage}» этабына катышып, ${max} упайдан ${score} упай топтогону үчүн`,
    contestWin: ({ contest, rank, g }) => `«${contest}» мелдешинде${T.ky.scope(g)} ${rank}-орунду ээлегени үчүн`,
    contestCert: ({ contest, score, max }) => `«${contest}» мелдешине катышып, ${max} упайдан ${score} упай топтогону үчүн`,
    org: 'Караван Ихлас кайрымдуулук фонду',
  },
  ru: {
    diploma: 'ДИПЛОМ',
    cert: 'СЕРТИФИКАТ',
    awarded: 'вручается',
    grade: (g) => `${g} класс`,
    place: 'место',
    scope: (g) => (g ? ` среди учеников ${g} класса` : ''),
    stageWin: ({ contest, stage, rank, g }) => `за ${rank} место${T.ru.scope(g)} на этапе «${stage}» конкурса «${contest}»`,
    stageCert: ({ contest, stage, score, max }) => `за участие в этапе «${stage}» конкурса «${contest}»: ${score} из ${max} баллов`,
    contestWin: ({ contest, rank, g }) => `за ${rank} место${T.ru.scope(g)} в конкурсе «${contest}»`,
    contestCert: ({ contest, score, max }) => `за участие в конкурсе «${contest}»: ${score} из ${max} баллов`,
    org: 'Благотворительный фонд «Караван Ихлас»',
  },
  en: {
    diploma: 'DIPLOMA',
    cert: 'CERTIFICATE',
    awarded: 'is awarded to',
    grade: (g) => `Grade ${g}`,
    place: 'place',
    scope: (g) => (g ? ` among grade ${g} students` : ''),
    stageWin: ({ contest, stage, rank, g }) => `for ${ordinal(rank)} place${T.en.scope(g)} in the “${stage}” stage of “${contest}”`,
    stageCert: ({ contest, stage, score, max }) => `for taking part in the “${stage}” stage of “${contest}”, scoring ${score} out of ${max}`,
    contestWin: ({ contest, rank, g }) => `for ${ordinal(rank)} place${T.en.scope(g)} in “${contest}”`,
    contestCert: ({ contest, score, max }) => `for taking part in “${contest}”, scoring ${score} out of ${max}`,
    org: 'Karavan Ihlas charity foundation',
  },
};

// Кочкор мүйүз оймосу (визитка сайттагыдай), 48×48 плитка
const HORN_UP = 'M24 46V25C24 13 12 8 12 17C12 23 19 24 19 19 M24 25C24 13 36 8 36 17C36 23 29 24 29 19';
const HORN_DOWN = 'M0 2V23C0 35 12 40 12 31C12 25 5 24 5 29 M48 2V23C48 35 36 40 36 31C36 25 43 24 43 29';

function hornBand(doc, x, y, w, h) {
  doc.save();
  doc.rect(x, y, w, h).clip();
  doc.rect(x, y, w, h).fill(C.pine);
  const scale = h / 48;
  const tile = 48 * scale;
  const count = Math.ceil(w / tile) + 1;
  const offset = x + (w - count * tile) / 2;
  for (let i = 0; i < count; i += 1) {
    doc.save();
    doc.translate(offset + i * tile, y).scale(scale);
    doc.lineWidth(4).lineCap('round').lineJoin('round');
    doc.path(HORN_UP).stroke(C.felt);
    doc.path(HORN_DOWN).stroke(C.saffron);
    doc.restore();
  }
  doc.restore();
}

function brandMark(doc, cx, cy, r) {
  doc.circle(cx, cy, r).fill(C.felt);
  doc.save();
  doc.translate(cx - r, cy - r).scale((r * 2) / 64);
  doc.lineWidth(4).lineCap('round');
  doc.path('M32 50V32C32 22 22 18 22 25C22 30 27 30 27 27 M32 32C32 22 42 18 42 25C42 30 37 30 37 27').stroke('#FFFFFF');
  doc.restore();
}

function medal(doc, cx, cy, rank, placeWord) {
  const colors = { 1: [C.saffron, C.saffronDark], 2: ['#C9D1D6', '#8A979F'], 3: ['#D99A6C', '#A86A3F'] }[rank] || [C.saffron, C.saffronDark];
  // ленталар
  doc.save();
  doc.polygon([cx - 26, cy - 70], [cx - 6, cy - 70], [cx + 10, cy - 20], [cx - 10, cy - 20]).fill(C.felt);
  doc.polygon([cx + 26, cy - 70], [cx + 6, cy - 70], [cx - 10, cy - 20], [cx + 10, cy - 20]).fill(C.feltInk);
  doc.restore();
  doc.circle(cx, cy, 40).fill(colors[1]);
  doc.circle(cx, cy, 34).fill(colors[0]);
  doc.font(FONT_BOLD).fontSize(30).fillColor(C.pine)
    .text(String(rank), cx - 40, cy - 22, { width: 80, align: 'center', lineBreak: false });
  doc.font(FONT).fontSize(10).fillColor(C.pine)
    .text(placeWord, cx - 40, cy + 10, { width: 80, align: 'center', lineBreak: false });
}

/**
 * @param {object} o
 * @param {'ky'|'ru'|'en'} o.lang
 * @param {string} o.name        — катышуучунун толук аты
 * @param {number|null} o.grade  — классы
 * @param {string} o.contest     — мелдештин аталышы
 * @param {string|null} o.stage  — этаптын аталышы (жалпы сертификат болсо null)
 * @param {number} o.rank
 * @param {number|null} o.rankGrade — орун ушул класстын ичинде болсо
 * @param {number} o.score
 * @param {number} o.maxScore
 * @param {Date} o.date
 * @param {string} o.url         — сайттын дареги
 */
function renderCertificate(o, stream) {
  const t = T[o.lang] || T.ky;
  const winner = o.rank >= 1 && o.rank <= 3;
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, info: { Title: `${winner ? t.diploma : t.cert} — ${o.name}` } });
  doc.pipe(stream);
  const W = doc.page.width;
  const H = doc.page.height;

  doc.rect(0, 0, W, H).fill(C.wool);
  doc.roundedRect(22, 22, W - 44, H - 44, 18).fill('#FFFFFF');
  hornBand(doc, 22, 22, W - 44, 40);
  hornBand(doc, 22, H - 62, W - 44, 40);
  doc.roundedRect(22, 22, W - 44, H - 44, 18).lineWidth(3).stroke(C.felt);

  const cx = W / 2;
  if (winner) medal(doc, cx, 150, o.rank, t.place);
  else brandMark(doc, cx, 128, 34);

  doc.font(FONT_BOLD).fontSize(46).fillColor(winner ? C.saffronDark : C.feltInk)
    .text(winner ? t.diploma : t.cert, 60, 205, { width: W - 120, align: 'center', characterSpacing: 6 });
  doc.font(FONT).fontSize(14).fillColor(C.muted)
    .text(t.awarded, 60, 262, { width: W - 120, align: 'center' });

  doc.font(FONT_BOLD).fontSize(36).fillColor(C.pine)
    .text(o.name, 60, 288, { width: W - 120, align: 'center' });
  let y = doc.y + 4;
  if (o.grade) {
    doc.font(FONT).fontSize(14).fillColor(C.muted).text(t.grade(o.grade), 60, y, { width: W - 120, align: 'center' });
    y = doc.y + 16;
  } else {
    y += 12;
  }

  const args = { contest: o.contest, stage: o.stage, rank: o.rank, g: o.rankGrade, score: o.score, max: o.maxScore };
  const body = o.stage
    ? (winner ? t.stageWin(args) : t.stageCert(args))
    : (winner ? t.contestWin(args) : t.contestCert(args));
  // Сапты сөз боюнча өзүбүз бөлөбүз: pdfkit "3-класстар" дегенди дефистен бөлүп салат
  doc.font(FONT).fontSize(17).fillColor(C.pine);
  const maxW = W - 220;
  const lines = [];
  for (const word of body.split(/\s+/)) {
    const cur = lines[lines.length - 1];
    if (cur && doc.widthOfString(`${cur} ${word}`) <= maxW) lines[lines.length - 1] = `${cur} ${word}`;
    else lines.push(word);
  }
  lines.forEach((line, i) => {
    doc.text(line, 110, y + i * 25, { width: maxW, align: 'center', lineBreak: false });
  });

  const fy = H - 112;
  doc.moveTo(90, fy - 8).lineTo(W - 90, fy - 8).lineWidth(0.8).stroke('#DCE4DD');
  doc.font(FONT_BOLD).fontSize(12).fillColor(C.pine).text(t.org, 90, fy, { width: 380, lineBreak: false });
  doc.font(FONT).fontSize(11).fillColor(C.muted).text(o.url, 90, fy + 17, { width: 380, lineBreak: false });
  doc.font(FONT).fontSize(12).fillColor(C.pine).text(fmtDate(o.date, o.lang), W - 90 - 300, fy, { width: 300, align: 'right', lineBreak: false });

  doc.end();
}

module.exports = { renderCertificate };
