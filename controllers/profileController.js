const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { validateProfile } = require('../utils/validators');

function show(req, res) {
    res.render('profile', {
        title: 'Your profile',
        errors: [],
        values: { name: req.user.name || '', city: req.user.city || '', phone: req.user.phone || '' },
    });
}

async function update(req, res) {
    const { errors, name, city, phone, changingPassword } = validateProfile(req.body);
    const values = { name, city, phone };
    if (errors.length) return res.status(400).render('profile', { title: 'Your profile', errors, values });

    const user = await User.findById(req.user._id);
    if (changingPassword) {
        const matches = await bcrypt.compare(req.body.currentPassword, user.password);
        if (!matches) {
            return res.status(400).render('profile', {
                title: 'Your profile',
                errors: ['Your current password is incorrect.'],
                values,
            });
        }
        user.password = await bcrypt.hash(req.body.newPassword, 10);
    }
    user.name = name;
    user.city = city;
    user.phone = phone;
    await user.save();
    req.session.flash = { type: 'success', message: 'Profile updated.' };
    res.redirect('/profile');
}

module.exports = { show, update };
