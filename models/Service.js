const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    serviceType: { type: String, required: true },
    description: { type: String, maxlength: 1000 },
    cost: { type: Number, required: true, min: 0 },
    date: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('Service', serviceSchema);
