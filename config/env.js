const fs = require('fs');
const path = require('path');

function loadEnvFile() {
    const file = path.join(__dirname, '..', '.env');
    if (!fs.existsSync(file)) return;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1) continue;
        const key = trimmed.slice(0, eq).trim();
        let value = trimmed.slice(eq + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.slice(1, -1);
        }
        if (process.env[key] === undefined) process.env[key] = value;
    }
}

loadEnvFile();

const config = {
    port: Number(process.env.PORT) || 3000,
    mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/vehicleDB',
    sessionSecret: process.env.SESSION_SECRET || '',
    autoApprove: process.env.AUTO_APPROVE_LISTINGS === 'true',
    adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD || '',
    adminName: process.env.ADMIN_NAME || 'Administrator',
};

if (!config.sessionSecret) {
    if (process.env.NODE_ENV === 'production') {
        throw new Error('SESSION_SECRET is required in production.');
    }
    config.sessionSecret = 'dev-only-session-secret-change-me';
    console.warn('SESSION_SECRET is not set. Using an insecure development secret.');
}

module.exports = config;
