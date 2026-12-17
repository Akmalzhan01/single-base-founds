// Мелдештин сертификаты/дипломы (PDF, A4 туурасынан).
// 1–3-орун — «Диплом» (I, II, III даража, медаль менен), калгандарга — катышканы үчүн «Сертификат».
// Көрүнүшү шырдактай: кара-жашыл талаа, тегерете кочкор мүйүз оймосу, ичинде ак кийиз,
// бурчтарында мүйүз, ылдыйда калпакчан төө.
const path = require('path');
const PDFDocument = require('pdfkit');

const FONT = path.join(__dirname, '../assets/fonts/arial.ttf');
const FONT_BOLD = path.join(__dirname, '../assets/fonts/arialbd.ttf');
const LOGO = path.join(__dirname, '../assets/karavan-logo.png');

const C = {
  felt: '#009746',
  feltInk: '#007A38',
  pine: '#0C3D25',
  saffron: '#F6B92B',
  saffronDark: '#C27F08',
  berry: '#E2465A',
  berryDark: '#B42D40',
  muted: '#5A6B61',
  paper: '#FFFCF3',
};

// Медалдын түсү: алтын, күмүш, коло
const METAL = {
  1: { face: '#F6B92B', edge: '#C27F08', shine: '#FFE08A', ink: '#5B3A00' },
  2: { face: '#D3DADF', edge: '#8D9AA3', shine: '#F2F5F7', ink: '#33424B' },
  3: { face: '#E0A577', edge: '#A8693C', shine: '#F6D3B5', ink: '#4D2A10' },
};
const ROMAN = { 1: 'I', 2: 'II', 3: 'III' };

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const fmtDate = (d, lang) => {
  const x = new Date(d);
  if (lang === 'uz') return `${x.getFullYear()} йил ${x.getDate()} ${MONTHS[x.getMonth()]}`;
  return `${x.getFullYear()}-ж. ${x.getDate()}-${MONTHS[x.getMonth()]}`;
};

const T = {
  ky: {
    diploma: 'ДИПЛОМ',
    cert: 'СЕРТИФИКАТ',
    degree: (r) => `${ROMAN[r]} даражадагы`,
    certSub: 'катышуучунун',
    awarded: 'ыйгарылат', // тексттин аягында: «…ээлегени үчүн ыйгарылат»
    age: (a) => `${a} жаш`,
    place: 'орун',
    scope: (g) => (g ? ` ${g} жаштагылар арасында` : ''),
    stageWin: ({ contest, stage, rank, g }) => `«${contest}» мелдешинин «${stage}» этабында${T.ky.scope(g)} ${rank}-орунду ээлегени үчүн`,
    stageCert: ({ contest, stage, score, max }) => `«${contest}» мелдешинин «${stage}» этабына катышып, ${max} тыйындан ${score} тыйын топтогону үчүн`,
    contestWin: ({ contest, rank, g }) => `«${contest}» мелдешинде${T.ky.scope(g)} ${rank}-орунду ээлегени үчүн`,
    contestCert: ({ contest, score, max }) => `«${contest}» мелдешине катышып, ${max} тыйындан ${score} тыйын топтогону үчүн`,
    org: 'Караван Ихлас кайрымдуулук фонду',
    wish: 'Билимиң арта берсин!',
  },
  uz: {
    diploma: 'ДИПЛОМ',
    cert: 'СЕРТИФИКАТ',
    degree: (r) => `${ROMAN[r]} даражали`,
    certSub: 'иштирокчиси',
    awarded: 'тақдирланади', // «…эгаллагани учун тақдирланади»
    age: (a) => `${a} ёш`,
    place: 'ўрин',
    scope: (g) => (g ? ` ${g} ёшлилар орасида` : ''),
    stageWin: ({ contest, stage, rank, g }) => `«${contest}» танловининг «${stage}» босқичида${T.uz.scope(g)} ${rank}-ўринни эгаллагани учун`,
    stageCert: ({ contest, stage, score, max }) => `«${contest}» танловининг «${stage}» босқичида қатнашиб, ${max} тангадан ${score} танга тўплагани учун`,
    contestWin: ({ contest, rank, g }) => `«${contest}» танловида${T.uz.scope(g)} ${rank}-ўринни эгаллагани учун`,
    contestCert: ({ contest, score, max }) => `«${contest}» танловида қатнашиб, ${max} тангадан ${score} танга тўплагани учун`,
    org: '«Караван Ихлас» хайрия жамғармаси',
    wish: 'Билиминг ортаверсин!',
  },
};

// ---------- Оймолор ----------

// Кочкор мүйүз (визитка сайттагыдай), 48×48 плитка
const HORN_UP = 'M24 46V25C24 13 12 8 12 17C12 23 19 24 19 19 M24 25C24 13 36 8 36 17C36 23 29 24 29 19';
const HORN_DOWN = 'M0 2V23C0 35 12 40 12 31C12 25 5 24 5 29 M48 2V23C48 35 36 40 36 31C36 25 43 24 43 29';

// Бир тилке мүйүз: (x, y) — тилкенин башы, len — узундугу, h — бийиктиги.
// angle 0 — үстү, 90 — оң жак, 180 — ылдый, 270 — сол жак.
function hornStrip(doc, x, y, len, h, angle) {
  doc.save();
  doc.translate(x, y).rotate(angle);
  doc.rect(0, 0, len, h).clip();
  const scale = h / 48;
  const tile = 48 * scale;
  const count = Math.ceil(len / tile) + 1;
  const offset = (len - count * tile) / 2;
  doc.lineWidth(4).lineCap('round').lineJoin('round');
  for (let i = 0; i < count; i += 1) {
    doc.save();
    doc.translate(offset + i * tile, 0).scale(scale);
    doc.path(HORN_UP).stroke(C.felt);
    doc.path(HORN_DOWN).stroke(C.saffron);
    doc.restore();
  }
  doc.restore();
}

// Бурчтагы эки мүйүз (кийиздин ичинде). (x, y) — бурчтун чокусу, sx/sy — кайсы жакка ачылат
function cornerHorns(doc, x, y, sx, sy, size) {
  const k = size / 40;
  doc.save();
  doc.translate(x, y).scale(sx * k, sy * k);
  doc.lineWidth(3.2).lineCap('round').lineJoin('round');
  doc.path('M0 0L10 10 M10 10V26C10 36 21 38 21 30C21 24 15 24 15 28 M10 10H26C36 10 38 21 30 21C24 21 24 15 28 15').stroke(C.saffronDark);
  doc.circle(4.5, 4.5, 2.6).fill(C.felt);
  doc.restore();
}

// Аталыштын эки жагындагы кичине мүйүз
function sideHorn(doc, x, y, dir, color) {
  doc.save();
  doc.translate(x, y).scale(dir * 0.55, 0.55);
  doc.lineWidth(4).lineCap('round').lineJoin('round');
  doc.path('M0 0H34 M34 0C46 0 50 -14 41 -16C35 -17 34 -10 38 -9 M34 0C46 0 50 14 41 16C35 17 34 10 38 9').stroke(color);
  doc.circle(-6, 0, 3).fill(color);
  doc.restore();
}

// Медаль-розетка: тиштүү алкак, ортосунда орун, ылдыйда эки тасма
function medal(doc, cx, cy, rank, placeWord) {
  const m = METAL[rank] || METAL[1];
  // тасмалар — кызыл жана жашыл, учтары кесилген
  const tail = (dir, color, dark) => {
    const x0 = cx + dir * 10;
    doc.polygon([x0 - 13, cy + 20], [x0 + 13, cy + 20], [x0 + dir * 26 + 13, cy + 82], [x0 + dir * 26, cy + 72], [x0 + dir * 26 - 13, cy + 84]).fill(color);
    doc.polygon([x0 - 13, cy + 20], [x0 + 13, cy + 20], [x0 + 9, cy + 34], [x0 - 9, cy + 34]).fill(dark);
  };
  tail(-1, C.berry, C.berryDark);
  tail(1, C.felt, C.feltInk);
  // тиштүү алкак
  const teeth = 32;
  const pts = [];
  for (let i = 0; i < teeth * 2; i += 1) {
    const a = (Math.PI * i) / teeth - Math.PI / 2;
    const r = i % 2 ? 50 : 55;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  doc.polygon(...pts).fill(m.edge);
  doc.circle(cx, cy, 46).fill(m.face);
  doc.circle(cx, cy, 39).lineWidth(1.6).stroke(m.shine);
  // жылтыр
  doc.save();
  doc.circle(cx, cy, 46).clip();
  doc.fillOpacity(0.35).polygon([cx - 60, cy - 10], [cx - 10, cy - 60], [cx + 4, cy - 60], [cx - 60, cy + 4]).fill('#FFFFFF');
  doc.restore();
  doc.fillOpacity(1);
  doc.font(FONT_BOLD).fontSize(40).fillColor(m.ink)
    .text(String(rank), cx - 40, cy - 27, { width: 80, align: 'center', lineBreak: false });
  doc.font(FONT_BOLD).fontSize(10).fillColor(m.ink)
    .text(placeWord, cx - 40, cy + 15, { width: 80, align: 'center', lineBreak: false, characterSpacing: 1.5 });
}

// Катышуучунун белгиси: шакекчеде фонддун логосу
function emblem(doc, cx, cy) {
  doc.circle(cx, cy, 50).fill(C.felt);
  doc.circle(cx, cy, 45).lineWidth(2).stroke(C.saffron);
  doc.circle(cx, cy, 41).fill('#FFFFFF');
  doc.image(LOGO, cx - 33, cy - 33, { width: 66 });
}

// Сайттагы төө (Camel.jsx, viewBox 100×82) — калпак кийгизилген
function camel(doc, x, y, w) {
  doc.save();
  doc.translate(x, y).scale(w / 100);
  doc.lineCap('round').lineJoin('round');
  doc.roundedRect(29, 50, 6, 28, 3).fill('#B98042');
  doc.roundedRect(63, 50, 6, 28, 3).fill('#B98042');
  doc.path('M20 44c-5 3-6 9-4 14').lineWidth(3).stroke('#C48F4C');
  doc.path('M67 46c9-2 12-10 12-20').lineWidth(11).stroke('#E2B26E');
  doc.ellipse(85, 23, 11, 7).fill('#E2B26E');
  doc.save();
  doc.rotate(-20, { origin: [80, 16] });
  doc.ellipse(80, 16, 2.4, 3.6).fill('#C48F4C');
  doc.restore();
  // калпак
  const hat = 'M77.5 17L81 4Q86 -1.5 91 4L94.5 16Z';
  doc.path(hat).fill('#FFFFFF');
  doc.path(hat).lineWidth(0.9).stroke('#173326');
  doc.path('M80.2 8.5Q86 6 91.8 8 M79.4 11.5Q86 9 92.8 11').lineWidth(0.9).stroke('#173326');
  doc.path('M76 18.6L78 14.2L86 13.4L94 13.2L96 17.6L86 18.2Z').fill('#173326');
  doc.circle(86.5, 21.5, 1.8).fill('#173326');
  doc.path('M93 25.5c1.2.2 2 .9 2.2 1.8').lineWidth(1.4).stroke('#9C6B33');
  doc.ellipse(46, 46, 27, 12).fill('#E2B26E');
  doc.path('M30 42c1-13 8-20 15-20s13 7 15 20z').fill('#E2B26E');
  doc.path('M31 40c2-9 8-14 14-14s12 5 14 14l-2 8H33z').fill(C.felt);
  doc.path('M33 48h24').lineWidth(3).stroke(C.saffron);
  doc.path('M41 33c0 4 8 4 8 0').lineWidth(2).stroke(C.saffron);
  doc.roundedRect(36, 50, 6, 28, 3).fill('#D29E5B');
  doc.roundedRect(70, 50, 6, 28, 3).fill('#D29E5B');
  doc.restore();
}

// Сапты сөз боюнча өзүбүз бөлөбүз: pdfkit "3-орунду" дегенди дефистен бөлүп салат
function wrapWords(doc, text, maxW) {
  const lines = [];
  for (const word of text.split(/[ \t\n]+/)) { //   бөлүнбөйт
    const cur = lines[lines.length - 1];
    if (cur && doc.widthOfString(`${cur} ${word}`) <= maxW) lines[lines.length - 1] = `${cur} ${word}`;
    else lines.push(word);
  }
  return lines;
}

// Саптарды тең бөлөт: бир сөз жалгыз калбашы үчүн эң тар туура келген кеңдикти издейт
function balancedWrap(doc, text, maxW) {
  const n = wrapWords(doc, text, maxW).length;
  let lo = maxW / 2;
  let hi = maxW;
  for (let i = 0; i < 12; i += 1) {
    const mid = (lo + hi) / 2;
    if (wrapWords(doc, text, mid).length > n) lo = mid;
    else hi = mid;
  }
  return wrapWords(doc, text, hi);
}

// Бир саптагы текстти сыйганча кичирейтет
function fitSize(doc, text, font, size, maxW, min) {
  let s = size;
  doc.font(font);
  while (s > min && doc.fontSize(s).widthOfString(text) > maxW) s -= 1;
  return s;
}

/**
 * @param {object} o
 * @param {'ky'|'uz'} o.lang
 * @param {string} o.name        — катышуучунун толук аты
 * @param {number|null} o.age    — жашы (мелдештеги жаш тобу)
 * @param {string} o.contest     — мелдештин аталышы
 * @param {string|null} o.stage  — этаптын аталышы (жалпы сертификат болсо null)
 * @param {number} o.rank
 * @param {number|null} o.rankAge — орун ушул жаштын ичинде болсо
 * @param {number} o.score       — тыйын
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
  const cx = W / 2;

  // Шырдак алкак: кара-жашыл талаа, тегерете мүйүз
  const F = 36;
  doc.rect(0, 0, W, H).fill(C.pine);
  hornStrip(doc, F, 4, W - 2 * F, F - 8, 0);
  hornStrip(doc, W - F, H - 4, W - 2 * F, F - 8, 180);
  hornStrip(doc, W - 4, F, H - 2 * F, F - 8, 90);
  hornStrip(doc, 4, H - F, H - 2 * F, F - 8, 270);
  for (const [x, y] of [[F / 2, F / 2], [W - F / 2, F / 2], [F / 2, H - F / 2], [W - F / 2, H - F / 2]]) {
    doc.circle(x, y, 10).fill(C.saffron);
    doc.circle(x, y, 4.5).fill(C.berry);
  }

  // Ак кийиз жана эки катар сайма
  doc.rect(F, F, W - 2 * F, H - 2 * F).fill(C.paper);
  doc.rect(F + 9, F + 9, W - 2 * F - 18, H - 2 * F - 18).lineWidth(1.6).stroke(C.saffronDark);
  doc.rect(F + 13, F + 13, W - 2 * F - 26, H - 2 * F - 26).lineWidth(0.6).stroke(C.felt);
  const k = F + 18;
  cornerHorns(doc, k, k, 1, 1, 40);
  cornerHorns(doc, W - k, k, -1, 1, 40);
  cornerHorns(doc, k, H - k, 1, -1, 40);
  cornerHorns(doc, W - k, H - k, -1, -1, 40);

  // Баш жагы: медаль же белги
  if (winner) medal(doc, cx, 118, o.rank, t.place);
  else emblem(doc, cx, 116);

  // Аталыш жана эки жагында мүйүз
  const title = winner ? t.diploma : t.cert;
  const spacing = 9;
  doc.font(FONT_BOLD).fontSize(50);
  const tw = doc.widthOfString(title, { characterSpacing: spacing }) - spacing;
  const ty = 206;
  doc.fillColor(winner ? C.saffronDark : C.feltInk).text(title, cx - tw / 2, ty, { characterSpacing: spacing, lineBreak: false });
  sideHorn(doc, cx - tw / 2 - 22, ty + 25, -1, C.felt);
  sideHorn(doc, cx + tw / 2 + 22, ty + 25, 1, C.felt);

  // Даражасы / «катышуучунун»
  const sub = winner ? t.degree(o.rank) : t.certSub;
  doc.font(FONT_BOLD).fontSize(15);
  const sw = doc.widthOfString(sub) + 34;
  const sy = 266;
  doc.roundedRect(cx - sw / 2, sy, sw, 26, 13).fill(winner ? C.saffron : '#E3F3E9');
  doc.fillColor(winner ? C.pine : C.feltInk).text(sub, cx - sw / 2, sy + 6, { width: sw, align: 'center', lineBreak: false });

  // Аты-жөнү
  const nameSize = fitSize(doc, o.name, FONT_BOLD, 38, W - 230, 14);
  doc.font(FONT_BOLD).fontSize(nameSize).fillColor(C.pine)
    .text(o.name, 100, 308 + (38 - nameSize) / 2, { width: W - 200, align: 'center', lineBreak: false });
  const nw = Math.min(W - 240, doc.widthOfString(o.name) + 70);
  const ly = 356;
  doc.moveTo(cx - nw / 2, ly).lineTo(cx - 9, ly).lineWidth(1.4).stroke(C.saffronDark);
  doc.moveTo(cx + 9, ly).lineTo(cx + nw / 2, ly).stroke(C.saffronDark);
  doc.polygon([cx, ly - 5], [cx + 5, ly], [cx, ly + 5], [cx - 5, ly]).fill(C.felt);
  if (o.age) {
    doc.font(FONT_BOLD).fontSize(13).fillColor(C.muted)
      .text(t.age(o.age), 100, ly + 9, { width: W - 200, align: 'center', lineBreak: false });
  }

  // Эмне үчүн
  const args = { contest: o.contest, stage: o.stage, rank: o.rank, g: o.rankAge, score: o.score, max: o.maxScore };
  const body = `${o.stage
    ? (winner ? t.stageWin(args) : t.stageCert(args))
    : (winner ? t.contestWin(args) : t.contestCert(args))} ${t.awarded}.`;
  let bodySize = 17;
  doc.font(FONT).fontSize(bodySize);
  const maxW = W - 250;
  let lines = balancedWrap(doc, body, maxW);
  if (lines.length > 2) {
    bodySize = 15;
    doc.fontSize(bodySize);
    lines = balancedWrap(doc, body, maxW);
  }
  const lh = bodySize * 1.45;
  doc.fillColor(C.pine);
  lines.slice(0, 3).forEach((line, i) => {
    doc.text(line, 125, 398 + i * lh, { width: maxW, align: 'center', lineBreak: false });
  });

  // Ылдыйы: фонд — төө — күнү
  const fy = H - F - 70;
  doc.image(LOGO, F + 74, fy - 2, { width: 38 });
  doc.font(FONT_BOLD).fontSize(12).fillColor(C.pine).text(t.org, F + 120, fy + 4, { width: 250, lineBreak: false });
  doc.font(FONT).fontSize(10.5).fillColor(C.muted).text(o.url.replace(/^https?:\/\//, ''), F + 120, fy + 21, { width: 250, lineBreak: false });

  camel(doc, cx - 34, fy - 26, 68);
  doc.font(FONT_BOLD).fontSize(10.5).fillColor(C.feltInk).text(t.wish, cx - 120, fy + 34, { width: 240, align: 'center', lineBreak: false });

  doc.font(FONT_BOLD).fontSize(12).fillColor(C.pine).text(fmtDate(o.date, o.lang), W - F - 74 - 250, fy + 12, { width: 250, align: 'right', lineBreak: false });

  doc.end();
}

module.exports = { renderCertificate };
