const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { formatPrice, formatNumber, safeNext } = require('../utils/text');
const { coverUrl, uploadUrl } = require('../utils/files');
const constants = require('../utils/constants');

async function locals(req, res, next) {
    try {
        if (!req.session.csrf) req.session.csrf = crypto.randomBytes(24).toString('hex');
        res.locals.csrf = req.session.csrf;
        res.locals.flash = req.session.flash || null;
        delete req.session.flash;
        res.locals.formatPrice = formatPrice;
        res.locals.formatNumber = formatNumber;
        res.locals.coverUrl = coverUrl;
        res.locals.uploadUrl = uploadUrl;
        res.locals.yearNow = new Date().getFullYear();
        res.locals.constants = constants;
        res.locals.charts = false;
        res.locals.currentPath = req.originalUrl.split('?')[0];
        res.locals.returnTo = safeNext(req.originalUrl) || '/';
        res.locals.compareIds = req.session.compare || [];
        res.locals.compareCount = res.locals.compareIds.length;
        res.locals.dbConnected = mongoose.connection.readyState === 1;
        res.locals.currentUser = null;
        res.locals.unread = 0;
        req.user = null;

        if (!req.session.userId || mongoose.connection.readyState !== 1) return next();
        const user = await User.findById(req.session.userId).select('-password');
        if (!user || user.active === false) {
            return req.session.destroy(() => next());
        }
        req.user = user;
        res.locals.currentUser = user;
        res.locals.unread = await Notification.countDocuments({ user: user._id, read: false });
        next();
    } catch (error) {
        next(error);
    }
}

module.exports = locals;
