const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
    name: { type: String, required: true, maxlength: 60 },
    email: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 2000 },
    read: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('ContactMessage', contactSchema);
