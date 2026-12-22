// Админ үчүн сүрөт жүктөө: мукаба жана суроолордун сүрөттөрү → Cloudinary (meldesh папкасы)
const multer = require('multer');
const AppError = require('../utils/appError');
const { cloudinary } = require('../config/cloudinary');

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (TYPES.includes(file.mimetype)
    ? cb(null, true)
    : cb(new AppError('Сүрөт гана жүктөөгө болот (JPG, PNG, WEBP, GIF)', 400))),
}).single('file');

// multer каталарын түшүнүктүү билдирүүгө айлантат
const single = (req, res, next) => parser(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(new AppError('Сүрөт 5 МБдан чоң болбосун', 400));
  return next(err);
});

// Бала жүктөгөн боёмо сүрөтү (Зукко): телефондон түз — 10 МБга чейин, HEIC да болот.
// Каталар код менен (photo_too_big, photo_type) — сайт өз тилине которот
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const photoParser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => (PHOTO_TYPES.includes(file.mimetype) ? cb(null, true) : cb(new AppError('photo_type', 400))),
}).single('photo');
const photo = (req, res, next) => photoParser(req, res, (err) => {
  if (err?.code === 'LIMIT_FILE_SIZE') return next(new AppError('photo_too_big', 400));
  if (err instanceof multer.MulterError) return next(new AppError('bad_request', 400));
  return next(err);
});

const toCloud = (file, { folder = 'meldesh', width = 1400 } = {}) => {
  if (!process.env.CLOUDINARY_CLOUD_NAME) throw new AppError('Cloudinary жөндөлгөн эмес (CLOUDINARY_* .env)', 503);
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: 'image', transformation: [{ width, crop: 'limit', quality: 'auto', fetch_format: 'auto' }] },
      (error, result) => (error ? reject(new AppError(`Жүктөлгөн жок: ${error.message}`, 502)) : resolve(result.secure_url))
    );
    stream.end(file.buffer);
  });
};

// Cloudinary'деги сүрөттү өчүрөт (URL'ден public_id табат). Биздин булуттагы сүрөт эмес болсо — тийбейт.
// Ката болсо ыргытпайт: иш базадан баары бир өчүрүлөт
const destroyCloud = async (url) => {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const m = /^https?:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(.+)$/i.exec(String(url || ''));
  if (!cloud || !m || m[1] !== cloud) return false;
  const parts = m[2].split('/');
  const v = parts.findIndex((x) => /^v\d+$/.test(x));
  const publicId = (v >= 0 ? parts.slice(v + 1) : parts).join('/').replace(/\.[a-z0-9]+$/i, '');
  if (!publicId) return false;
  try {
    const r = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
    return r?.result === 'ok';
  } catch {
    return false;
  }
};

module.exports = { single, photo, toCloud, destroyCloud };
