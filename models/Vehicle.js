const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    ownerName: { type: String, trim: true, maxlength: 60 },
    vehicleType: { type: String, enum: ['Car', 'Bike', 'Truck'], default: 'Car' },
    regNumber: { type: String, trim: true, maxlength: 20 },
    brand: { type: String, trim: true, maxlength: 40, index: true },
    model: { type: String, trim: true, maxlength: 60 },
    modelYear: { type: Number, min: 1950, max: 2100 },
    price: { type: Number, min: 0, index: true },
    mileage: { type: Number, min: 0 },
    fuelType: { type: String, enum: ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG', ''] },
    transmission: { type: String, enum: ['Automatic', 'Manual', ''] },
    condition: { type: String, enum: ['New', 'Used', ''] },
    engineCapacity: { type: String, trim: true, maxlength: 30 },
    location: { type: String, trim: true, maxlength: 60, index: true },
    description: { type: String, maxlength: 4000 },
    image: { type: String, default: '' },
    images: [{ type: String }],
    listingStatus: { type: String, enum: ['pending', 'approved', 'rejected', 'removed'], default: 'pending', index: true },
    availability: { type: String, enum: ['available', 'sold', 'inactive'], default: 'available' },
    status: { type: String, default: 'Available' },
    featured: { type: Boolean, default: false },
    views: { type: Number, default: 0 },
}, { timestamps: true });

vehicleSchema.index({ listingStatus: 1, availability: 1, createdAt: -1 });
vehicleSchema.index({ brand: 1, model: 1 });

module.exports = mongoose.model('Vehicle', vehicleSchema);
