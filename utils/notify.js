const Notification = require('../models/Notification');
const { safeNext } = require('./text');

async function notify(userId, text, link, type = 'info') {
    if (!userId) return;
    const destination = safeNext(link) || '/notifications';
    await Notification.create({ user: userId, text, link: destination, type });
}

module.exports = { notify };
