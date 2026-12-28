const mongoose = require('mongoose');

const wishlistSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
}, { timestamps: true });

wishlistSchema.index({ user: 1, vehicle: 1 }, { unique: true });

module.exports = mongoose.model('Wishlist', wishlistSchema);
