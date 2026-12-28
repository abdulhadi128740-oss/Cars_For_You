const fs = require('fs');
const path = require('path');

const uploadDir = path.join(__dirname, '..', 'public', 'uploads');

function ensureUploadDir() {
    fs.mkdirSync(uploadDir, { recursive: true });
}

function safeImageName(name) {
    if (!name || name === 'no-image.jpg') return '';
    const base = path.basename(name);
    if (!/^[\w.-]+$/.test(base)) return '';
    return base;
}

function uploadUrl(name) {
    const safe = safeImageName(name);
    return safe ? `/uploads/${safe}` : '/img/placeholder.svg';
}

function coverUrl(vehicle) {
    if (!vehicle) return '/img/placeholder.svg';
    return uploadUrl(vehicle.image) !== '/img/placeholder.svg'
        ? uploadUrl(vehicle.image)
        : uploadUrl(vehicle.images && vehicle.images[0]);
}

function removeUploaded(names) {
    const unique = [...new Set((names || []).map(safeImageName).filter(Boolean))];
    for (const name of unique) {
        fs.unlink(path.join(uploadDir, name), () => {});
    }
}

function filesFromRequest(req) {
    if (Array.isArray(req.files)) return req.files;
    if (req.file) return [req.file];
    return [];
}

module.exports = { uploadDir, ensureUploadDir, safeImageName, uploadUrl, coverUrl, removeUploaded, filesFromRequest };
