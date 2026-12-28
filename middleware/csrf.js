const { filesFromRequest, removeUploaded } = require('../utils/files');

function verifyCsrf(req, res, next) {
    const token = req.body && req.body._csrf;
    if (!req.session.csrf || typeof token !== 'string' || token !== req.session.csrf) {
        removeUploaded(filesFromRequest(req).map((file) => file.filename));
        return res.status(403).render('error', {
            title: 'Form expired',
            message: 'This form expired or was submitted from another site. Go back and try again.',
        });
    }
    next();
}

module.exports = { verifyCsrf };
