const Inquiry = require('../models/Inquiry');
const { validateInquiry, validateReply } = require('../utils/validators');
const { loadVisible } = require('./vehicleController');
const { isPublicListing } = require('../utils/listings');
const { notify } = require('../utils/notify');
const HttpError = require('../utils/httpError');

function titleOf(vehicle) {
    return [vehicle.modelYear, vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Vehicle';
}

async function create(req, res) {
    const vehicle = await loadVisible(req, req.params.id);
    const sellerId = vehicle.seller && vehicle.seller._id;
    if (!isPublicListing(vehicle)) throw new HttpError(400, 'This vehicle is not available for inquiries.');
    if (!sellerId) throw new HttpError(400, 'This listing has no seller to contact.');
    if (String(sellerId) === String(req.user._id)) throw new HttpError(400, 'You cannot contact yourself about your own listing.');
    if (req.user.role === 'admin') throw new HttpError(403, 'Use a buyer account to contact sellers.');
    const { errors, message, phone } = validateInquiry(req.body);
    if (errors.length) {
        req.session.flash = { type: 'danger', message: errors[0] };
        return res.redirect(`/vehicles/${vehicle._id}#contact`);
    }
    const existing = await Inquiry.findOne({ vehicle: vehicle._id, buyer: req.user._id, status: 'open' });
    if (existing) {
        req.session.flash = { type: 'warning', message: 'You already have an open inquiry for this vehicle.' };
        return res.redirect('/inquiries');
    }
    await Inquiry.create({
        vehicle: vehicle._id,
        vehicleTitle: titleOf(vehicle),
        buyer: req.user._id,
        seller: sellerId,
        message,
        phone,
    });
    await notify(sellerId, `New inquiry about ${titleOf(vehicle)}.`, '/seller/inquiries', 'inquiry');
    req.session.flash = { type: 'success', message: 'Your inquiry was sent to the seller.' };
    res.redirect('/inquiries');
}

async function mine(req, res) {
    const inquiries = await Inquiry.find({ buyer: req.user._id }).sort({ createdAt: -1 }).populate('seller', 'name city');
    res.render('inquiries', { title: 'Your inquiries', inquiries });
}

async function sellerInbox(req, res) {
    const inquiries = await Inquiry.find({ seller: req.user._id }).sort({ createdAt: -1 }).populate('buyer', 'name city');
    res.render('seller/inquiries', { title: 'Buyer inquiries', inquiries });
}

async function respond(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Inquiry not found.');
    const inquiry = await Inquiry.findById(req.params.id);
    if (!inquiry || String(inquiry.seller) !== String(req.user._id)) throw new HttpError(404, 'Inquiry not found.');
    if (req.body.action === 'close') {
        inquiry.status = 'closed';
        await inquiry.save();
        req.session.flash = { type: 'success', message: 'Inquiry closed.' };
        return res.redirect('/seller/inquiries');
    }
    const { errors, reply } = validateReply(req.body);
    if (errors.length) {
        req.session.flash = { type: 'danger', message: errors[0] };
        return res.redirect('/seller/inquiries');
    }
    inquiry.reply = reply;
    inquiry.status = 'replied';
    inquiry.repliedAt = new Date();
    await inquiry.save();
    await notify(inquiry.buyer, `The seller replied about ${inquiry.vehicleTitle}.`, '/inquiries', 'reply');
    req.session.flash = { type: 'success', message: 'Reply sent to the buyer.' };
    res.redirect('/seller/inquiries');
}

module.exports = { create, mine, sellerInbox, respond };
