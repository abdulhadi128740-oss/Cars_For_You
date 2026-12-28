const Vehicle = require('../models/Vehicle');
const Inquiry = require('../models/Inquiry');
const Service = require('../models/Service');
const Wishlist = require('../models/Wishlist');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const config = require('../config/env');
const HttpError = require('../utils/httpError');
const { validateVehicle } = require('../utils/validators');
const { canManageListing } = require('../utils/listings');
const { filesFromRequest, removeUploaded, safeImageName } = require('../utils/files');
const { vehicleTypes } = require('../utils/constants');

async function dashboard(req, res) {
    const seller = req.user._id;
    const [grouped, listings, inquiries, openInquiries] = await Promise.all([
        Vehicle.aggregate([
            { $match: { seller } },
            { $group: {
                _id: null,
                total: { $sum: 1 },
                views: { $sum: '$views' },
                live: { $sum: { $cond: [{ $and: [{ $eq: ['$listingStatus', 'approved'] }, { $eq: ['$availability', 'available'] }] }, 1, 0] } },
                pending: { $sum: { $cond: [{ $eq: ['$listingStatus', 'pending'] }, 1, 0] } },
                cars: { $sum: { $cond: [{ $eq: ['$vehicleType', 'Car'] }, 1, 0] } },
                bikes: { $sum: { $cond: [{ $eq: ['$vehicleType', 'Bike'] }, 1, 0] } },
                trucks: { $sum: { $cond: [{ $eq: ['$vehicleType', 'Truck'] }, 1, 0] } },
            } },
        ]),
        Vehicle.find({ seller }).sort({ createdAt: -1 }),
        Inquiry.find({ seller }).sort({ createdAt: -1 }).limit(5).populate('buyer', 'name'),
        Inquiry.countDocuments({ seller, status: 'open' }),
    ]);
    const stats = grouped[0] || { total: 0, views: 0, live: 0, pending: 0, cars: 0, bikes: 0, trucks: 0 };
    stats.inactive = Math.max(0, stats.total - stats.live - stats.pending);
    stats.openInquiries = openInquiries;
    res.render('seller/dashboard', { title: 'Seller dashboard', stats, listings, inquiries, charts: true });
}

function formValues(vehicle, body) {
    const source = body || vehicle || {};
    return {
        brand: source.brand || '',
        model: source.model || '',
        vehicleType: source.vehicleType || 'Car',
        modelYear: source.modelYear || new Date().getFullYear(),
        price: source.price ?? '',
        mileage: source.mileage ?? '',
        fuelType: source.fuelType || '',
        transmission: source.transmission || '',
        condition: source.condition || '',
        engineCapacity: source.engineCapacity || '',
        location: source.location || (vehicle ? '' : ''),
        description: source.description || '',
        regNumber: source.regNumber || '',
    };
}

function showCreate(req, res) {
    res.render('seller/form', {
        title: 'Add a vehicle',
        formAction: '/seller/vehicles',
        values: { ...formValues(), location: req.user.city || '' },
        errors: [],
        vehicle: null,
    });
}

function namesFrom(files) {
    return files.map((file) => file.filename).filter(safeImageName);
}

async function create(req, res) {
    const files = filesFromRequest(req);
    const uploaded = namesFrom(files);
    const { errors, data } = validateVehicle(req.body, { requireImages: true, imageCount: uploaded.length });
    if (errors.length) {
        removeUploaded(uploaded);
        return res.status(400).render('seller/form', {
            title: 'Add a vehicle',
            formAction: '/seller/vehicles',
            values: formValues(null, req.body),
            errors,
            vehicle: null,
        });
    }
    const listingStatus = config.autoApprove ? 'approved' : 'pending';
    await Vehicle.create({
        ...data,
        seller: req.user._id,
        ownerName: req.user.name,
        images: uploaded,
        image: uploaded[0],
        listingStatus,
        availability: 'available',
        status: 'Available',
    });
    req.session.flash = {
        type: 'success',
        message: listingStatus === 'approved'
            ? 'Listing published.'
            : 'Listing submitted. It will appear publicly after an administrator approves it.',
    };
    res.redirect('/seller');
}

async function ownVehicle(req) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'That listing could not be found.');
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle || !canManageListing(vehicle, req.user)) throw new HttpError(404, 'That listing could not be found.');
    return vehicle;
}

async function showEdit(req, res) {
    const vehicle = await ownVehicle(req);
    res.render('seller/form', {
        title: 'Edit listing',
        formAction: `/seller/vehicles/${vehicle._id}`,
        values: formValues(vehicle),
        errors: [],
        vehicle,
    });
}

async function update(req, res) {
    const vehicle = await ownVehicle(req);
    const files = filesFromRequest(req);
    const uploaded = namesFrom(files);
    const remove = [].concat(req.body.removeImages || []).map(safeImageName).filter(Boolean);
    const kept = (vehicle.images || []).filter((name) => safeImageName(name) && !remove.includes(safeImageName(name)));
    const images = [...kept, ...uploaded].slice(0, 6);
    const overflow = [...kept, ...uploaded].slice(6);
    const { errors, data } = validateVehicle(req.body, { requireImages: true, imageCount: images.length });
    if (errors.length) {
        removeUploaded(uploaded);
        return res.status(400).render('seller/form', {
            title: 'Edit listing',
            formAction: `/seller/vehicles/${vehicle._id}`,
            values: formValues(vehicle, req.body),
            errors,
            vehicle,
        });
    }
    removeUploaded(remove.concat(overflow));
    Object.assign(vehicle, data, {
        images,
        image: images[0] || '',
        ownerName: req.user.name,
    });
    await vehicle.save();
    req.session.flash = { type: 'success', message: 'Listing updated.' };
    res.redirect('/seller');
}

async function setAvailability(req, res) {
    const vehicle = await ownVehicle(req);
    const next = req.body.availability;
    if (!['available', 'sold', 'inactive'].includes(next)) throw new HttpError(400, 'Choose a valid listing state.');
    vehicle.availability = next;
    vehicle.status = next === 'available' ? 'Available' : next === 'sold' ? 'Sold' : 'Inactive';
    await vehicle.save();
    req.session.flash = { type: 'success', message: 'Listing status updated.' };
    res.redirect('/seller');
}

async function remove(req, res) {
    const vehicle = await ownVehicle(req);
    const conversations = await Conversation.find({ vehicle: vehicle._id }).select('_id');
    await Promise.all([
        Message.deleteMany({ conversation: { $in: conversations.map((item) => item._id) } }),
        Conversation.deleteMany({ vehicle: vehicle._id }),
        Wishlist.deleteMany({ vehicle: vehicle._id }),
        Service.deleteMany({ vehicleId: vehicle._id }),
        vehicle.deleteOne(),
    ]);
    removeUploaded([...(vehicle.images || []), vehicle.image]);
    req.session.flash = { type: 'success', message: 'Listing deleted.' };
    res.redirect('/seller');
}

module.exports = { dashboard, showCreate, create, showEdit, update, setAvailability, remove, vehicleTypes };
