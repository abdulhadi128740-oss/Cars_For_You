const bcrypt = require('bcryptjs');
const User = require('../models/User');
const config = require('../config/env');

async function prepareDatabase() {
    const legacy = await User.find({ $or: [{ role: { $exists: false } }, { role: null }] });
    for (const user of legacy) {
        user.role = 'admin';
        user.active = true;
        if (!user.name) user.name = user.username || 'Administrator';
        await user.save();
    }

    if (!config.adminEmail || !config.adminPassword) {
        console.warn('ADMIN_EMAIL or ADMIN_PASSWORD is not set. No administrator account was created.');
        return;
    }
    const existing = await User.findOne({ email: config.adminEmail });
    if (existing) return;
    const password = await bcrypt.hash(config.adminPassword, 10);
    await User.create({
        name: config.adminName,
        email: config.adminEmail,
        username: config.adminEmail,
        password,
        role: 'admin',
        active: true,
    });
    console.log(`Administrator account ready for ${config.adminEmail}`);
}

module.exports = { prepareDatabase };
