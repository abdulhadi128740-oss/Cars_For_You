const Wishlist = require('../models/Wishlist');
const Vehicle = require('../models/Vehicle');
const { safeNext } = require('../utils/text');
const { canViewListing } = require('../utils/listings');
const HttpError = require('../utils/httpError');

async function index(req, res) {
    const rows = await Wishlist.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('vehicle');
    const vehicles = rows.map((row) => row.vehicle).filter(Boolean);
    res.render('wishlist', { title: 'Saved vehicles', vehicles, wishedIds: vehicles.map((vehicle) => String(vehicle._id)) });
}

async function toggle(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'That vehicle could not be found.');
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle || !canViewListing(vehicle, req.user)) throw new HttpError(404, 'That vehicle could not be found.');
    const existing = await Wishlist.findOne({ user: req.user._id, vehicle: vehicle._id });
    if (existing) {
        await existing.deleteOne();
        req.session.flash = { type: 'success', message: 'Removed from your wishlist.' };
    } else {
        try {
            await Wishlist.create({ user: req.user._id, vehicle: vehicle._id });
            req.session.flash = { type: 'success', message: 'Saved to your wishlist.' };
        } catch (error) {
            if (error.code !== 11000) throw error;
        }
    }
    res.redirect(safeNext(req.body.returnTo) || '/wishlist');
}

module.exports = { index, toggle };
