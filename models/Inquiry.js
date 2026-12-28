const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema({
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, index: true },
    vehicleTitle: { type: String, required: true, maxlength: 120 },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, required: true, maxlength: 2000 },
    phone: { type: String, maxlength: 20 },
    reply: { type: String, maxlength: 2000 },
    status: { type: String, enum: ['open', 'replied', 'closed'], default: 'open', index: true },
    repliedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('Inquiry', inquirySchema);
