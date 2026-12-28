const Report = require('../models/Report');
const ContactMessage = require('../models/ContactMessage');
const { validateReport, validateContact } = require('../utils/validators');
const { loadVisible } = require('./vehicleController');
const HttpError = require('../utils/httpError');

async function create(req, res) {
    const vehicle = await loadVisible(req, req.params.id);
    const { errors, reason, details } = validateReport(req.body);
    if (errors.length) {
        req.session.flash = { type: 'danger', message: errors[0] };
        return res.redirect(`/vehicles/${vehicle._id}#report`);
    }
    const title = [vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Vehicle';
    await Report.create({
        reporter: req.user._id,
        vehicle: vehicle._id,
        vehicleTitle: title,
        reason,
        details,
    });
    req.session.flash = { type: 'success', message: 'Report submitted. An administrator will review it.' };
    res.redirect(`/vehicles/${vehicle._id}`);
}

async function adminList(req, res) {
    const [reports, contacts] = await Promise.all([
        Report.find().sort({ createdAt: -1 }).limit(100).populate('reporter', 'name email'),
        ContactMessage.find().sort({ createdAt: -1 }).limit(100),
    ]);
    res.render('admin/reports', { title: 'Reports', reports, contacts });
}

async function resolve(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Report not found.');
    const report = await Report.findById(req.params.id);
    if (!report) throw new HttpError(404, 'Report not found.');
    report.status = 'resolved';
    await report.save();
    req.session.flash = { type: 'success', message: 'Report marked resolved.' };
    res.redirect('/admin/reports');
}

async function showContact(req, res) {
    res.render('contact', { title: 'Contact', errors: [], values: { name: req.user ? req.user.name : '', email: req.user ? req.user.email : '', message: '' } });
}

async function sendContact(req, res) {
    const { errors, name, email, message } = validateContact(req.body);
    if (errors.includes('__honeypot__')) return res.redirect('/contact');
    const visible = errors.filter((error) => error !== '__honeypot__');
    if (visible.length) {
        return res.status(400).render('contact', { title: 'Contact', errors: visible, values: { name, email, message } });
    }
    await ContactMessage.create({ name, email, message });
    req.session.flash = { type: 'success', message: 'Message received. We will review it shortly.' };
    res.redirect('/contact');
}

async function readContact(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Message not found.');
    await ContactMessage.updateOne({ _id: req.params.id }, { read: true });
    res.redirect('/admin/reports');
}

module.exports = { create, adminList, resolve, showContact, sendContact, readContact };
