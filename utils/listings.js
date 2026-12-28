const { escapeRegex, asString } = require('./text');
const { fuels, transmissions, vehicleTypes } = require('./constants');

function publicConditions() {
    return [
        { $or: [{ listingStatus: 'approved' }, { listingStatus: { $exists: false } }] },
        { $or: [{ availability: 'available' }, { availability: { $exists: false } }] },
        { status: { $nin: ['Sold', 'Inactive', 'Removed'] } },
    ];
}

function isPublicListing(vehicle) {
    if (!vehicle) return false;
    const listingStatus = vehicle.listingStatus || 'approved';
    const availability = vehicle.availability || 'available';
    const status = vehicle.status || 'Available';
    return listingStatus === 'approved' && availability === 'available' && !['Sold', 'Inactive', 'Removed'].includes(status);
}

function canViewListing(vehicle, user) {
    if (!vehicle) return false;
    const listingStatus = vehicle.listingStatus || 'approved';
    if (listingStatus === 'approved') return true;
    if (!user) return false;
    if (user.role === 'admin') return true;
    const sellerId = vehicle.seller && (vehicle.seller._id || vehicle.seller);
    return sellerId && String(sellerId) === String(user._id);
}

function canManageListing(vehicle, user) {
    if (!vehicle || !user || user.role !== 'seller') return false;
    const sellerId = vehicle.seller && (vehicle.seller._id || vehicle.seller);
    return sellerId && String(sellerId) === String(user._id);
}

function readQueryString(value, max = 80) {
    return asString(value).trim().slice(0, max);
}

function buildVehicleQuery(query) {
    const conditions = publicConditions();
    const filters = {};
    const q = readQueryString(query.q);
    const brand = readQueryString(query.brand, 40);
    const model = readQueryString(query.model, 60);
    const location = readQueryString(query.location, 60);
    const year = readQueryString(query.year, 4);
    const fuel = readQueryString(query.fuel, 20);
    const transmission = readQueryString(query.transmission, 20);
    const type = readQueryString(query.type, 20);
    let minPrice = readQueryString(query.minPrice, 12);
    let maxPrice = readQueryString(query.maxPrice, 12);

    if (q) {
        const rx = new RegExp(escapeRegex(q), 'i');
        conditions.push({ $or: [{ brand: rx }, { model: rx }] });
        filters.q = q;
    }
    if (brand) {
        conditions.push({ brand: new RegExp(escapeRegex(brand), 'i') });
        filters.brand = brand;
    }
    if (model) {
        conditions.push({ model: new RegExp(escapeRegex(model), 'i') });
        filters.model = model;
    }
    if (location) {
        conditions.push({ location: new RegExp(escapeRegex(location), 'i') });
        filters.location = location;
    }
    if (year) {
        const yearNumber = Number(year);
        if (Number.isInteger(yearNumber)) {
            conditions.push({ modelYear: yearNumber });
            filters.year = String(yearNumber);
        }
    }
    if (fuels.includes(fuel)) {
        conditions.push({ fuelType: fuel });
        filters.fuel = fuel;
    }
    if (transmissions.includes(transmission)) {
        conditions.push({ transmission });
        filters.transmission = transmission;
    }
    if (vehicleTypes.includes(type)) {
        conditions.push({ vehicleType: type });
        filters.type = type;
    }

    const price = {};
    let min = minPrice === '' ? null : Number(minPrice);
    let max = maxPrice === '' ? null : Number(maxPrice);
    if (min !== null && Number.isFinite(min) && min >= 0) price.$gte = min;
    else min = null;
    if (max !== null && Number.isFinite(max) && max >= 0) price.$lte = max;
    else max = null;
    if (min !== null && max !== null && min > max) {
        const swap = price.$gte;
        price.$gte = price.$lte;
        price.$lte = swap;
        const swapLabel = min;
        min = max;
        max = swapLabel;
    }
    if (Object.keys(price).length) conditions.push({ price });
    if (min !== null) filters.minPrice = String(min);
    if (max !== null) filters.maxPrice = String(max);

    const sortKey = ['newest', 'price_asc', 'price_desc'].includes(query.sort) ? query.sort : 'newest';
    filters.sort = sortKey;
    const sort = sortKey === 'price_asc'
        ? { price: 1, createdAt: -1 }
        : sortKey === 'price_desc'
            ? { price: -1, createdAt: -1 }
            : { createdAt: -1 };

    const page = Math.max(1, parseInt(query.page, 10) || 1);
    return { mongo: { $and: conditions }, filters, sort, page };
}

module.exports = { publicConditions, isPublicListing, canViewListing, canManageListing, buildVehicleQuery };
