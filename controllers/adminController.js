const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Report = require('../models/Report');
const Inquiry = require('../models/Inquiry');
const HttpError = require('../utils/httpError');
const { clean, escapeRegex } = require('../utils/text');

async function dashboard(req, res) {
    const [users, listings, pending, reports, inquiries] = await Promise.all([
        User.countDocuments(),
        Vehicle.countDocuments(),
        Vehicle.countDocuments({ listingStatus: 'pending' }),
        Report.countDocuments({ status: 'open' }),
        Inquiry.countDocuments(),
    ]);
    const recent = await Vehicle.find({ listingStatus: 'pending' }).sort({ createdAt: -1 }).limit(5).populate('seller', 'name email');
    res.render('admin/dashboard', {
        title: 'Admin',
        stats: { users, listings, pending, reports, inquiries },
        recent,
    });
}

async function users(req, res) {
    const q = clean(req.query.q, 80);
    const filter = q ? { $or: [
        { name: new RegExp(escapeRegex(q), 'i') },
        { email: new RegExp(escapeRegex(q), 'i') },
    ] } : {};
    const people = await User.find(filter).select('-password').sort({ createdAt: -1 }).limit(100);
    res.render('admin/users', { title: 'Users', people, q });
}

async function updateUser(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'User not found.');
    const person = await User.findById(req.params.id);
    if (!person) throw new HttpError(404, 'User not found.');
    if (String(person._id) === String(req.user._id)) {
        req.session.flash = { type: 'warning', message: 'You cannot change your own admin access here.' };
        return res.redirect('/admin/users');
    }
    if (person.role === 'admin') {
        req.session.flash = { type: 'warning', message: 'Other administrator accounts are left unchanged.' };
        return res.redirect('/admin/users');
    }
    if (req.body.role && ['buyer', 'seller'].includes(req.body.role)) person.role = req.body.role;
    if (req.body.active === 'true' || req.body.active === 'false') person.active = req.body.active === 'true';
    await person.save();
    req.session.flash = { type: 'success', message: 'User updated.' };
    res.redirect('/admin/users');
}

async function listings(req, res) {
    const status = ['pending', 'approved', 'rejected', 'removed', 'all'].includes(req.query.status) ? req.query.status : 'pending';
    const filter = status === 'all' ? {} : { listingStatus: status };
    const vehicles = await Vehicle.find(filter).sort({ createdAt: -1 }).limit(100).populate('seller', 'name email');
    res.render('admin/listings', { title: 'Listings', vehicles, status });
}

async function moderate(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Listing not found.');
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) throw new HttpError(404, 'Listing not found.');
    const action = req.body.action;
    if (action === 'approve') {
        vehicle.listingStatus = 'approved';
        if (vehicle.availability === 'available') vehicle.status = 'Available';
    } else if (action === 'reject') {
        vehicle.listingStatus = 'rejected';
        vehicle.featured = false;
    } else if (action === 'remove') {
        vehicle.listingStatus = 'removed';
        vehicle.availability = 'inactive';
        vehicle.status = 'Removed';
        vehicle.featured = false;
    } else if (action === 'feature') {
        vehicle.featured = !vehicle.featured;
    } else {
        throw new HttpError(400, 'Unknown moderation action.');
    }
    await vehicle.save();
    const { notify } = require('../utils/notify');
    if (vehicle.seller && action !== 'feature') {
        const labels = { approve: 'approved', reject: 'rejected', remove: 'removed' };
        await notify(vehicle.seller, `Your listing was ${labels[action]}.`, '/seller', 'moderation');
    }
    req.session.flash = { type: 'success', message: 'Listing updated.' };
    const status = ['pending', 'approved', 'rejected', 'removed', 'all'].includes(req.body.status) ? req.body.status : 'pending';
    res.redirect(`/admin/listings?status=${status}`);
}

module.exports = { dashboard, users, updateUser, listings, moderate };
