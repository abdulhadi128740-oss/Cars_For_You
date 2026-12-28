const Service = require('../models/Service');
const Vehicle = require('../models/Vehicle');
const { validateService } = require('../utils/validators');
const { canViewListing, canManageListing } = require('../utils/listings');
const HttpError = require('../utils/httpError');
const { formatPrice } = require('../utils/text');

async function show(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'That vehicle could not be found.');
    const vehicle = await Vehicle.findById(req.params.id).populate('seller', 'name');
    if (!vehicle || !canViewListing(vehicle, req.user)) throw new HttpError(404, 'That vehicle could not be found.');
    const history = await Service.find({ vehicleId: vehicle._id }).sort({ date: -1 });
    const totalSpent = history.reduce((sum, row) => sum + (row.cost || 0), 0);
    res.render('service-history', {
        title: 'Service history',
        vehicle,
        history,
        totalSpent,
        totalLabel: formatPrice(totalSpent),
        canEdit: canManageListing(vehicle, req.user) || (req.user && req.user.role === 'admin'),
        errors: [],
    });
}

async function add(req, res) {
    if (!require('mongoose').isValidObjectId(req.params.id)) throw new HttpError(404, 'That vehicle could not be found.');
    const vehicle = await Vehicle.findById(req.params.id);
    const allowed = vehicle && (canManageListing(vehicle, req.user) || (req.user && req.user.role === 'admin'));
    if (!allowed) throw new HttpError(403, 'Only the seller can add service records.');
    const { errors, serviceType, description, cost } = validateService(req.body);
    if (errors.length) {
        req.session.flash = { type: 'danger', message: errors[0] };
        return res.redirect(`/service/${vehicle._id}`);
    }
    await Service.create({ vehicleId: vehicle._id, serviceType, description, cost });
    req.session.flash = { type: 'success', message: 'Service record added.' };
    res.redirect(`/service/${vehicle._id}`);
}

module.exports = { show, add };
