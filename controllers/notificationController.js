const Notification = require('../models/Notification');
const { safeNext } = require('../utils/text');
const HttpError = require('../utils/httpError');

async function index(req, res) {
    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.render('notifications', { title: 'Notifications', notifications });
}

async function open(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Notification not found.');
    const notification = await Notification.findOne({ _id: req.params.id, user: req.user._id });
    if (!notification) throw new HttpError(404, 'Notification not found.');
    notification.read = true;
    await notification.save();
    res.redirect(safeNext(notification.link) || '/notifications');
}

async function readAll(req, res) {
    await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
    res.redirect('/notifications');
}

module.exports = { index, open, readAll };
