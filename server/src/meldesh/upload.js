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

const toCloud = (file) => {
  if (!process.env.CLOUDINARY_CLOUD_NAME) throw new AppError('Cloudinary жөндөлгөн эмес (CLOUDINARY_* .env)', 503);
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'meldesh', resource_type: 'image', transformation: [{ width: 1400, crop: 'limit', quality: 'auto', fetch_format: 'auto' }] },
      (error, result) => (error ? reject(new AppError(`Жүктөлгөн жок: ${error.message}`, 502)) : resolve(result.secure_url))
    );
    stream.end(file.buffer);
  });
};

module.exports = { single, toCloud };
