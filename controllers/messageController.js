const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { loadVisible } = require('./vehicleController');
const { isPublicListing } = require('../utils/listings');
const { validateMessage } = require('../utils/validators');
const { notify } = require('../utils/notify');
const HttpError = require('../utils/httpError');

function isParty(conversation, user) {
    return String(conversation.buyer._id || conversation.buyer) === String(user._id)
        || String(conversation.seller._id || conversation.seller) === String(user._id);
}

async function inbox(req, res) {
    const conversations = await Conversation.find({
        $or: [{ buyer: req.user._id }, { seller: req.user._id }],
    }).sort({ lastMessageAt: -1 })
        .populate('vehicle', 'brand model modelYear image images')
        .populate('buyer', 'name')
        .populate('seller', 'name');
    res.render('messages/inbox', { title: 'Messages', conversations });
}

async function start(req, res) {
    const vehicle = await loadVisible(req, req.params.id);
    const sellerId = vehicle.seller && (vehicle.seller._id || vehicle.seller);
    if (!isPublicListing(vehicle)) throw new HttpError(400, 'This vehicle is not available for messages.');
    if (!sellerId) throw new HttpError(400, 'This listing has no seller to message.');
    if (String(sellerId) === String(req.user._id)) throw new HttpError(400, 'You cannot message yourself.');
    if (req.user.role === 'admin') throw new HttpError(403, 'Use a buyer or seller account to message.');
    const { errors, message } = validateMessage(req.body);
    if (errors.length) {
        req.session.flash = { type: 'danger', message: errors[0] };
        return res.redirect(`/vehicles/${vehicle._id}#contact`);
    }
    let conversation = await Conversation.findOne({ vehicle: vehicle._id, buyer: req.user._id, seller: sellerId });
    if (!conversation) {
        try {
            conversation = await Conversation.create({ vehicle: vehicle._id, buyer: req.user._id, seller: sellerId });
        } catch (error) {
            if (error.code !== 11000) throw error;
            conversation = await Conversation.findOne({ vehicle: vehicle._id, buyer: req.user._id, seller: sellerId });
        }
    }
    await Message.create({ conversation: conversation._id, sender: req.user._id, body: message });
    conversation.lastMessageAt = new Date();
    await conversation.save();
    const label = [vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'a listing';
    await notify(sellerId, `New message about ${label}.`, `/messages/${conversation._id}`, 'message');
    res.redirect(`/messages/${conversation._id}`);
}

async function show(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Conversation not found.');
    const conversation = await Conversation.findById(req.params.id)
        .populate('vehicle', 'brand model modelYear image images listingStatus')
        .populate('buyer', 'name')
        .populate('seller', 'name');
    if (!conversation || !isParty(conversation, req.user)) throw new HttpError(404, 'Conversation not found.');
    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 }).populate('sender', 'name');
    res.render('messages/thread', { title: 'Conversation', conversation, messages });
}

async function reply(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'Conversation not found.');
    const conversation = await Conversation.findById(req.params.id).populate('vehicle', 'brand model');
    if (!conversation || !isParty(conversation, req.user)) throw new HttpError(404, 'Conversation not found.');
    const { errors, message } = validateMessage(req.body);
    if (errors.length) {
        req.session.flash = { type: 'danger', message: errors[0] };
        return res.redirect(`/messages/${conversation._id}`);
    }
    await Message.create({ conversation: conversation._id, sender: req.user._id, body: message });
    conversation.lastMessageAt = new Date();
    await conversation.save();
    const other = String(conversation.buyer) === String(req.user._id) ? conversation.seller : conversation.buyer;
    const label = conversation.vehicle ? [conversation.vehicle.brand, conversation.vehicle.model].filter(Boolean).join(' ') : 'a listing';
    await notify(other, `New message about ${label || 'a listing'}.`, `/messages/${conversation._id}`, 'message');
    res.redirect(`/messages/${conversation._id}`);
}

module.exports = { inbox, start, show, reply };
