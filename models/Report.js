const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    vehicleTitle: { type: String, maxlength: 120 },
    reason: { type: String, required: true, maxlength: 80 },
    details: { type: String, required: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'resolved'], default: 'open', index: true },
}, { timestamps: true });

module.exports = mongoose.model('Report', reportSchema);
