const path = require('path');
const multer = require('multer');
const { ensureUploadDir, uploadDir } = require('../utils/files');

ensureUploadDir();

const allowed = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const mime = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const safeExt = allowed.has(ext) ? ext : '';
        cb(null, `vehicle-${Date.now()}-${Math.round(Math.random() * 1e9)}${safeExt}`);
    },
});

function fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.has(ext) || !mime.has(file.mimetype)) {
        return cb(new Error('UNSUPPORTED_IMAGE'));
    }
    cb(null, true);
}

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 3 * 1024 * 1024, files: 6 },
});

module.exports = { upload };
