const { vehicleTypes, fuels, transmissions, conditions, signupRoles, serviceTypes, reportReasons } = require('./constants');
const { clean, asString } = require('./text');

function emailOf(value) {
    const email = asString(value).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return '';
    return email;
}

function passwordError(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
        return 'Use a password between 8 and 72 characters.';
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return 'Use a password with at least one letter and one number.';
    }
    return '';
}

function validateSignup(body) {
    const errors = [];
    const name = clean(body.name, 60);
    const email = emailOf(body.email);
    const city = clean(body.city, 60);
    const phone = clean(body.phone, 20);
    const role = signupRoles.includes(body.role) ? body.role : '';
    if (name.length < 2) errors.push('Enter your name.');
    if (!email) errors.push('Enter a valid email address.');
    if (!role) errors.push('Choose whether you are buying or selling.');
    if (city && city.length < 2) errors.push('Enter a valid city.');
    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) errors.push('Enter a valid phone number.');
    const pw = passwordError(body.password);
    if (pw) errors.push(pw);
    if (body.password !== body.confirm) errors.push('Passwords do not match.');
    if (clean(body.company, 80)) errors.push('__honeypot__');
    return { errors, values: { name, email, city, phone, role } };
}

function validateLogin(body) {
    const identity = clean(body.identity, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const errors = [];
    if (!identity) errors.push('Enter your email or username.');
    if (!password) errors.push('Enter your password.');
    return { errors, identity, password };
}

function optionalNumber(value) {
    if (value === undefined || value === null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : NaN;
}

function validateVehicle(body, { requireImages = false, imageCount = 0 } = {}) {
    const errors = [];
    const currentYear = new Date().getFullYear() + 1;
    const data = {
        brand: clean(body.brand, 40),
        model: clean(body.model, 60),
        vehicleType: vehicleTypes.includes(body.vehicleType) ? body.vehicleType : '',
        modelYear: optionalNumber(body.modelYear),
        price: optionalNumber(body.price),
        mileage: optionalNumber(body.mileage),
        fuelType: fuels.includes(body.fuelType) ? body.fuelType : '',
        transmission: transmissions.includes(body.transmission) ? body.transmission : '',
        condition: conditions.includes(body.condition) ? body.condition : '',
        engineCapacity: clean(body.engineCapacity, 30),
        location: clean(body.location, 60),
        description: clean(body.description, 4000),
        regNumber: clean(body.regNumber, 20).toUpperCase(),
    };

    if (data.brand.length < 2) errors.push('Enter the brand.');
    if (data.model.length < 1) errors.push('Enter the model.');
    if (!data.vehicleType) errors.push('Choose a vehicle type.');
    if (!Number.isInteger(data.modelYear) || data.modelYear < 1950 || data.modelYear > currentYear) {
        errors.push(`Enter a model year between 1950 and ${currentYear}.`);
    }
    if (!Number.isFinite(data.price) || data.price <= 0 || data.price > 999999999) errors.push('Enter a valid asking price.');
    if (!Number.isInteger(data.mileage) || data.mileage < 0 || data.mileage > 2000000) errors.push('Enter mileage in kilometres.');
    if (!data.fuelType) errors.push('Choose a fuel type.');
    if (!data.transmission) errors.push('Choose a transmission.');
    if (!data.condition) errors.push('Choose the condition.');
    if (data.location.length < 2) errors.push('Enter the city or area.');
    if (data.description.length < 10) errors.push('Describe the vehicle in at least 10 characters.');
    if (data.regNumber && !/^[A-Z0-9 -]{2,20}$/.test(data.regNumber)) errors.push('Registration can only contain letters, numbers, spaces, and hyphens.');
    if (requireImages && imageCount < 1) errors.push('Add at least one vehicle photo.');
    if (imageCount > 6) errors.push('A listing can have up to 6 photos.');
    return { errors, data };
}

function validateInquiry(body) {
    const errors = [];
    const message = clean(body.message, 2000);
    const phone = clean(body.phone, 20);
    if (message.length < 10) errors.push('Write a message of at least 10 characters.');
    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) errors.push('Enter a valid phone number.');
    return { errors, message, phone };
}

function validateReply(body) {
    const reply = clean(body.reply, 2000);
    const errors = [];
    if (reply.length < 2) errors.push('Write a reply before sending.');
    return { errors, reply };
}

function validateMessage(body) {
    const message = clean(body.body, 2000);
    const errors = [];
    if (message.length < 1) errors.push('Write a message.');
    return { errors, message };
}

function validateReport(body) {
    const errors = [];
    const reason = reportReasons.includes(body.reason) ? body.reason : '';
    const details = clean(body.details, 1000);
    if (!reason) errors.push('Choose a reason.');
    if (details.length < 10) errors.push('Describe the problem in at least 10 characters.');
    return { errors, reason, details };
}

function validateContact(body) {
    const errors = [];
    const name = clean(body.name, 60);
    const email = emailOf(body.email);
    const message = clean(body.message, 2000);
    if (name.length < 2) errors.push('Enter your name.');
    if (!email) errors.push('Enter a valid email address.');
    if (message.length < 10) errors.push('Write a message of at least 10 characters.');
    if (clean(body.company, 80)) errors.push('__honeypot__');
    return { errors, name, email, message };
}

function validateService(body) {
    const errors = [];
    const serviceType = serviceTypes.includes(body.serviceType) ? body.serviceType : '';
    const description = clean(body.description, 1000);
    const cost = optionalNumber(body.cost);
    if (!serviceType) errors.push('Choose a service type.');
    if (!Number.isFinite(cost) || cost < 0 || cost > 100000000) errors.push('Enter a valid cost.');
    return { errors, serviceType, description, cost };
}

function validateProfile(body) {
    const errors = [];
    const name = clean(body.name, 60);
    const city = clean(body.city, 60);
    const phone = clean(body.phone, 20);
    if (name.length < 2) errors.push('Enter your name.');
    if (city && city.length < 2) errors.push('Enter a valid city.');
    if (phone && !/^[0-9+\-\s()]{7,20}$/.test(phone)) errors.push('Enter a valid phone number.');
    const changingPassword = asString(body.newPassword).length > 0 || asString(body.confirm).length > 0;
    if (changingPassword) {
        if (!asString(body.currentPassword)) errors.push('Enter your current password to change it.');
        const pw = passwordError(body.newPassword);
        if (pw) errors.push(pw);
        if (body.newPassword !== body.confirm) errors.push('New passwords do not match.');
    }
    return { errors, name, city, phone, changingPassword };
}

module.exports = {
    emailOf,
    passwordError,
    validateSignup,
    validateLogin,
    validateVehicle,
    validateInquiry,
    validateReply,
    validateMessage,
    validateReport,
    validateContact,
    validateService,
    validateProfile,
};
