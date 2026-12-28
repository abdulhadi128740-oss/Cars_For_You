const Vehicle = require('../models/Vehicle');
const Wishlist = require('../models/Wishlist');
const Service = require('../models/Service');
const HttpError = require('../utils/httpError');
const { buildVehicleQuery, publicConditions, canViewListing } = require('../utils/listings');
const { safeNext } = require('../utils/text');

const PAGE_SIZE = 9;

async function wishedIdsFor(user, vehicles) {
    if (!user || !vehicles.length) return [];
    const rows = await Wishlist.find({
        user: user._id,
        vehicle: { $in: vehicles.map((vehicle) => vehicle._id) },
    }).select('vehicle');
    return rows.map((row) => String(row.vehicle));
}

async function home(req, res) {
    const match = { $and: publicConditions() };
    const [total, cars, bikes, featuredSeed, brands] = await Promise.all([
        Vehicle.countDocuments(match),
        Vehicle.countDocuments({ $and: [...publicConditions(), { vehicleType: 'Car' }] }),
        Vehicle.countDocuments({ $and: [...publicConditions(), { vehicleType: 'Bike' }] }),
        Vehicle.find({ $and: [...publicConditions(), { featured: true }] }).sort({ createdAt: -1 }).limit(3),
        Vehicle.aggregate([
            { $match: match },
            { $match: { brand: { $nin: [null, ''] } } },
            { $group: { _id: '$brand', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } },
            { $limit: 12 },
        ]),
    ]);
    let featured = featuredSeed;
    if (featured.length < 3) {
        const fillers = await Vehicle.find({
            $and: publicConditions(),
            _id: { $nin: featured.map((vehicle) => vehicle._id) },
        }).sort({ createdAt: -1 }).limit(3 - featured.length);
        featured = featured.concat(fillers);
    }
    const recent = await Vehicle.find({
        $and: publicConditions(),
        _id: { $nin: featured.map((vehicle) => vehicle._id) },
    }).sort({ createdAt: -1 }).limit(6);
    const wishedIds = await wishedIdsFor(req.user, featured.concat(recent));
    res.render('index', {
        title: '',
        stats: { total, cars, bikes },
        featured,
        recent,
        brands,
        wishedIds,
    });
}

async function list(req, res) {
    const { mongo, filters, sort, page } = buildVehicleQuery(req.query);
    const total = await Vehicle.countDocuments(mongo);
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const safePage = Math.min(page, pages);
    const vehicles = await Vehicle.find(mongo).sort(sort).skip((safePage - 1) * PAGE_SIZE).limit(PAGE_SIZE);
    const wishedIds = await wishedIdsFor(req.user, vehicles);
    res.locals.filters = filters;
    res.locals.qs = (overrides = {}) => {
        const params = new URLSearchParams();
        Object.entries({ ...filters, ...overrides }).forEach(([key, value]) => {
            if (value !== undefined && value !== null && String(value) !== '') params.set(key, String(value));
        });
        const text = params.toString();
        return text ? `?${text}` : '';
    };
    res.render('vehicles', {
        title: 'Browse vehicles',
        vehicles,
        total,
        page: safePage,
        pages,
        filters,
        wishedIds,
    });
}

async function loadVisible(req, id) {
    if (!require('mongoose').isValidObjectId(id)) throw new HttpError(404, 'That vehicle could not be found.');
    const vehicle = await Vehicle.findById(id).populate('seller', 'name city createdAt');
    if (!vehicle || !canViewListing(vehicle, req.user)) throw new HttpError(404, 'That vehicle could not be found.');
    return vehicle;
}

async function detail(req, res) {
    const vehicle = await loadVisible(req, req.params.id);
    const sellerId = vehicle.seller && vehicle.seller._id;
    const isOwner = req.user && sellerId && String(sellerId) === String(req.user._id);
    if (!isOwner && (vehicle.listingStatus || 'approved') === 'approved') {
        await Vehicle.updateOne({ _id: vehicle._id }, { $inc: { views: 1 } });
        vehicle.views += 1;
    }
    const [related, history, saved, estimate] = await Promise.all([
        vehicle.brand
            ? Vehicle.find({
                $and: publicConditions(),
                _id: { $ne: vehicle._id },
                brand: vehicle.brand,
            }).sort({ createdAt: -1 }).limit(3)
            : [],
        Service.find({ vehicleId: vehicle._id }).sort({ date: -1 }).limit(8),
        req.user ? Wishlist.exists({ user: req.user._id, vehicle: vehicle._id }) : null,
        priceEstimate(vehicle),
    ]);
    res.render('vehicle', {
        title: [vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Vehicle',
        vehicle,
        related,
        history,
        saved: Boolean(saved),
        isOwner,
        estimate,
        wishedIds: await wishedIdsFor(req.user, related),
    });
}

async function priceEstimate(vehicle) {
    if (!vehicle.brand || !vehicle.model || !vehicle.modelYear) return null;
    const sample = await Vehicle.find({
        $and: publicConditions(),
        _id: { $ne: vehicle._id },
        brand: vehicle.brand,
        model: vehicle.model,
        modelYear: { $gte: vehicle.modelYear - 2, $lte: vehicle.modelYear + 2 },
        price: { $gt: 0 },
    }).select('price');
    if (sample.length < 3) return { enough: false, count: sample.length };
    const prices = sample.map((item) => item.price).sort((a, b) => a - b);
    const mid = Math.floor(prices.length / 2);
    const median = prices.length % 2 ? prices[mid] : Math.round((prices[mid - 1] + prices[mid]) / 2);
    return { enough: true, count: prices.length, median, low: prices[0], high: prices[prices.length - 1] };
}

async function addCompare(req, res) {
    const id = String(req.body.vehicleId || '');
    if (!require('mongoose').isValidObjectId(id)) throw new HttpError(400, 'Choose a valid vehicle to compare.');
    const vehicle = await Vehicle.findById(id);
    if (!vehicle || !canViewListing(vehicle, req.user)) throw new HttpError(404, 'That vehicle could not be found.');
    const list = (req.session.compare || []).filter((item) => item !== id);
    if ((req.session.compare || []).includes(id)) {
        req.session.compare = list;
        req.session.flash = { type: 'success', message: 'Removed from comparison.' };
    } else if ((req.session.compare || []).length >= 3) {
        req.session.flash = { type: 'warning', message: 'You can compare up to 3 vehicles. Remove one first.' };
    } else {
        req.session.compare = [...(req.session.compare || []), id];
        req.session.flash = { type: 'success', message: 'Added to comparison.' };
    }
    const back = safeNext(req.body.returnTo) || '/compare';
    res.redirect(back);
}

async function showCompare(req, res) {
    const ids = (req.session.compare || []).slice(0, 3);
    const found = ids.length ? await Vehicle.find({ _id: { $in: ids } }) : [];
    const vehicles = ids
        .map((id) => found.find((vehicle) => String(vehicle._id) === id))
        .filter((vehicle) => vehicle && canViewListing(vehicle, req.user));
    req.session.compare = vehicles.map((vehicle) => String(vehicle._id));
    res.render('compare', { title: 'Compare vehicles', vehicles });
}

async function removeCompare(req, res) {
    const id = String(req.params.id || '');
    req.session.compare = (req.session.compare || []).filter((item) => item !== id);
    res.redirect('/compare');
}

module.exports = { home, list, detail, addCompare, showCompare, removeCompare, loadVisible };
