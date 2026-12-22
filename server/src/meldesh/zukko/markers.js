// Боёмо барагындагы 4 ArUco белги (ARUCO_MIP_36h12) аркылуу сүрөттү тегиздөө.
//  Ар бир сандын өз белгилери бар: №1 — 10, 11, 12, 13 (сол үстү, оң үстү, оң асты, сол асты),
//  №2 — 14…17, №3 — 18…21 ж.б. Баары 60 топтом (сөздүктө 250 белги), №61 кайра №1 сыяктуу.
//  Ошентип башка сандын боёмосу таанылып, четке кагылат ('wrong_issue').
//  Белгинин кара чарчысы 14 мм, барактын четтеринен 8 мм ичкериде (ак алкагы андан сырткары).
//  Бала барак кыйшык, бурулуп же алыстан тартса да — белгилерди таап, перспективаны оңдойт
//  жана баракты так кесип, JPEG (туурасы 1200 px) кайтарат. 4 белгиден 3ү жетиштүү.
const sharp = require('sharp');
const { AR } = require('js-aruco2');

const DICT = 'ARUCO_MIP_36h12';
const PAGE_MM = { w: 210, h: 297 }; // A4. Журналдын барагы башка өлчөмдө болсо — ушул жерди өзгөртүңүз
const MARKER_MM = 14; // кара чарчынын өлчөмү
const MARGIN_MM = 8; // барактын четинен белгинин кара чарчысына чейин
const FIRST_ID = 10;
const SETS = 60; // 10 + 60 × 4 = 250 — ARUCO_MIP_36h12 сөздүгүнүн өлчөмү
// Сандын номеринен топтомдун индекси (0…59)
const setOf = (n) => (Math.max(1, Math.floor(Number(n)) || 1) - 1) % SETS;
// Сандын 4 белгиси: [сол үстү, оң үстү, оң асты, сол асты]
const idsForIssue = (n) => { const b = FIRST_ID + setOf(n) * 4; return [b, b + 1, b + 2, b + 3]; };
const IDS = idsForIssue(1);
// Топтом индекси ушул санга эң жакын номерге айланат (мис. №62 үчүн 0-топтом → №61)
const issueOfSet = (set, near) => {
  const n = Math.max(1, Math.floor(Number(near)) || 1);
  const c = n - setOf(n) + set;
  return [c - SETS, c, c + SETS].filter((v) => v >= 1).sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0];
};
const OUT_W = 1200;
const SIZES = [1600, 2400, 1000]; // ушул өлчөмдөрдө издейт (биринде табылса жетет)

// Белгинин кара чарчысы барактын кайсы жеринде (мм). pos: 0 — сол үстү, 1 — оң үстү, 2 — оң асты, 3 — сол асты
const markerOriginMm = (pos) => {
  const { w, h } = PAGE_MM;
  return {
    x: pos === 0 || pos === 3 ? MARGIN_MM : w - MARGIN_MM - MARKER_MM,
    y: pos === 0 || pos === 1 ? MARGIN_MM : h - MARGIN_MM - MARKER_MM,
  };
};
// Белгинин 4 бурчу (мм): сол үстү, оң үстү, оң асты, сол асты
const markerCornersMm = (pos) => {
  const { x: x0, y: y0 } = markerOriginMm(pos);
  return [
    { x: x0, y: y0 },
    { x: x0 + MARKER_MM, y: y0 },
    { x: x0 + MARKER_MM, y: y0 + MARKER_MM },
    { x: x0, y: y0 + MARKER_MM },
  ];
};

// Гаусс ыкмасы менен Ax = b
const solve = (A, b) => {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
};

// Гомография (эң кичине квадраттар): from[i] → to[i]. Кайтарат: (x, y) → { x, y }
const homography = (from, to) => {
  const ATA = Array.from({ length: 8 }, () => new Array(8).fill(0));
  const ATb = new Array(8).fill(0);
  const add = (row, v) => {
    for (let i = 0; i < 8; i++) {
      ATb[i] += row[i] * v;
      for (let j = 0; j < 8; j++) ATA[i][j] += row[i] * row[j];
    }
  };
  from.forEach(({ x, y }, i) => {
    const { x: u, y: v } = to[i];
    add([x, y, 1, 0, 0, 0, -x * u, -y * u], u);
    add([0, 0, 0, x, y, 1, -x * v, -y * v], v);
  });
  const h = solve(ATA, ATb);
  if (!h || h.some((n) => !Number.isFinite(n))) return null;
  return (x, y) => {
    const d = h[6] * x + h[7] * y + 1;
    return { x: (h[0] * x + h[1] * y + h[2]) / d, y: (h[3] * x + h[4] * y + h[5]) / d };
  };
};

const detector = () => new AR.Detector({ dictionaryName: DICT });

// Сүрөттөгү бардык Зукко белгилери: { [id]: corners }
const findMarkers = (rgba, width, height) => {
  const found = {};
  for (const m of detector().detect({ width, height, data: rgba })) {
    if (m.id >= FIRST_ID && m.id < FIRST_ID + SETS * 4 && !found[m.id]) found[m.id] = m.corners;
  }
  return found;
};
const countIn = (found, ids) => ids.filter((id) => found[id]).length;
// Башка сандын топтому: 3–4 белгиси табылса — анын индекси, болбосо -1
const otherSet = (found, own) => {
  const sets = {};
  for (const id of Object.keys(found).map(Number)) {
    const s = Math.floor((id - FIRST_ID) / 4);
    if (s !== own) sets[s] = (sets[s] || 0) + 1;
  }
  const hit = Object.entries(sets).sort((a, b) => b[1] - a[1]).find(([, c]) => c >= 3);
  return hit ? Number(hit[0]) : -1;
};

const decode = (buffer, size) => sharp(buffer, { failOn: 'none' })
  .rotate() // EXIF боюнча бурат (телефон сүрөттөрү)
  .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

// Негизги функция. Кайтарат:
//  { ok: true, image: <JPEG Buffer>, found: [10, 11, 12, 13] }
//  { ok: false, reason: 'no_markers' | 'bad_image', found: [...] }
//  { ok: false, reason: 'wrong_issue', otherIssue: 4, found: [...] } — сүрөттө башка сандын белгилери
const processColoring = async (buffer, issueNumber = 1) => {
  const own = idsForIssue(issueNumber);
  let best = null;
  let other = null; // башка сандын белгилери табылган учур
  for (const size of SIZES) {
    let img;
    try {
      img = await decode(buffer, size);
    } catch {
      return { ok: false, reason: 'bad_image', found: [] };
    }
    const { data, info } = img;
    const all = findMarkers(new Uint8ClampedArray(data.buffer, data.byteOffset, data.length), info.width, info.height);
    const found = {};
    own.forEach((id) => { if (all[id]) found[id] = all[id]; });
    if (!best || countIn(found, own) > countIn(best.found, own)) best = { data, info, found };
    if (countIn(found, own) === 4) break;
    if (!other) {
      const s = otherSet(all, setOf(issueNumber));
      if (s >= 0) other = { set: s, found: Object.keys(all).map(Number).filter((id) => Math.floor((id - FIRST_ID) / 4) === s) };
    }
    if (info.width < size && info.height < size) break; // сүрөт мындан чоң эмес — кайра декоддоонун пайдасы жок
  }
  const ids = own.filter((id) => best.found[id]);
  if (ids.length < 3) {
    if (other) return { ok: false, reason: 'wrong_issue', otherIssue: issueOfSet(other.set, issueNumber), found: other.found.sort((a, b) => a - b) };
    return { ok: false, reason: 'no_markers', found: ids };
  }

  // Барак (мм) → сүрөт (px): ар бир табылган белгинин 4 бурчу
  const page = [];
  const photo = [];
  for (const id of ids) {
    markerCornersMm(own.indexOf(id)).forEach((p, i) => {
      page.push(p);
      photo.push(best.found[id][i]);
    });
  }
  const norm = Math.max(best.info.width, best.info.height);
  const toPhoto = homography(page.map((p) => ({ x: p.x / 300, y: p.y / 300 })), photo.map((p) => ({ x: p.x / norm, y: p.y / norm })));
  if (!toPhoto) return { ok: false, reason: 'no_markers', found: ids };

  // Текшерүү: белгилердин бурчтары гомографияга туура келеби (жалган табылгандан сактайт)
  const markerPx = Math.max(...ids.map((id) => {
    const c = best.found[id];
    return Math.hypot(c[0].x - c[2].x, c[0].y - c[2].y);
  }));
  const maxErr = Math.max(...page.map((p, i) => {
    const q = toPhoto(p.x / 300, p.y / 300);
    return Math.hypot(q.x * norm - photo[i].x, q.y * norm - photo[i].y);
  }));
  if (maxErr > Math.max(4, markerPx * 0.25)) return { ok: false, reason: 'no_markers', found: ids };

  // Тегиздөө: ар бир чыгуучу пиксел үчүн сүрөттөгү ордун таап, билинеардык түстү алат
  const W = OUT_W;
  const H = Math.round((OUT_W * PAGE_MM.h) / PAGE_MM.w);
  const mmPerPx = PAGE_MM.w / W;
  const { data: src, info } = best;
  const sw = info.width;
  const sh = info.height;
  const ch = info.channels; // 4 (RGBA)
  const out = Buffer.alloc(W * H * 3, 255);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const q = toPhoto(((x + 0.5) * mmPerPx) / 300, ((y + 0.5) * mmPerPx) / 300);
      const fx = q.x * norm - 0.5;
      const fy = q.y * norm - 0.5;
      if (fx < 0 || fy < 0 || fx > sw - 1 || fy > sh - 1) continue; // барактын бул жери сүрөткө кирген эмес — ак
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const x1 = Math.min(x0 + 1, sw - 1);
      const y1 = Math.min(y0 + 1, sh - 1);
      const ax = fx - x0;
      const ay = fy - y0;
      const o = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) {
        const p00 = src[(y0 * sw + x0) * ch + c];
        const p10 = src[(y0 * sw + x1) * ch + c];
        const p01 = src[(y1 * sw + x0) * ch + c];
        const p11 = src[(y1 * sw + x1) * ch + c];
        out[o + c] = (p00 * (1 - ax) + p10 * ax) * (1 - ay) + (p01 * (1 - ax) + p11 * ax) * ay;
      }
    }
  }
  const image = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 88 }).toBuffer();
  return { ok: true, image, found: ids };
};

// Дизайнер үчүн: белгинин SVG'си (кара чарчы + ак алкак). viewBox 10 бирдик: 1 бирдик ак алкак, 8 — кара чарчы
const markerSvg = (id) => new AR.Dictionary(DICT).generateSVG(id);
const UNIT_MM = MARKER_MM / 8; // 1 бирдик = 1.75 мм
const markerInner = (id) => markerSvg(id).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
// Бир белги, басууга даяр өлчөмдө (ак алкагы менен 17.5 мм)
const markerFileSvg = (id) => `<svg xmlns="http://www.w3.org/2000/svg" width="${UNIT_MM * 10}mm" height="${UNIT_MM * 10}mm" viewBox="0 0 10 10">${markerInner(id)}</svg>`;
// Сандын үлгү барагы: 4 белгиси ордунда турат
const templateSvg = (issueNumber) => {
  const { w, h } = PAGE_MM;
  const n = Math.max(1, Math.floor(Number(issueNumber)) || 1);
  const marks = idsForIssue(n).map((id, pos) => {
    const o = markerOriginMm(pos);
    return `<g transform="translate(${o.x - UNIT_MM} ${o.y - UNIT_MM}) scale(${UNIT_MM})">${markerInner(id)}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="white"/><text x="${w / 2}" y="${h / 2}" font-family="Arial" font-size="6" text-anchor="middle" fill="#999">Zukko №${n}: bo'yama shu yerda (A4)</text>${marks}</svg>`;
};

module.exports = {
  processColoring, markerSvg, markerFileSvg, templateSvg, idsForIssue, setOf, homography,
  PAGE_MM, MARKER_MM, MARGIN_MM, IDS, SETS,
};
