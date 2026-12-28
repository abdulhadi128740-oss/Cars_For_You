const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    name: { type: String, trim: true, maxlength: 60 },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true, maxlength: 120 },
    username: { type: String, unique: true, sparse: true, trim: true, maxlength: 120 },
    password: { type: String, required: true },
    role: { type: String, enum: ['buyer', 'seller', 'admin'], default: 'buyer' },
    phone: { type: String, trim: true, maxlength: 20 },
    city: { type: String, trim: true, maxlength: 60 },
    active: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
