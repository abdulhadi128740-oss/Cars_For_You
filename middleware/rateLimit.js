const hits = new Map();

function rateLimit({ windowMs, max, message }) {
    return (req, res, next) => {
        const now = Date.now();
        if (hits.size > 5000) hits.clear();
        const key = `${req.path}:${req.ip}`;
        const entry = hits.get(key);
        if (!entry || now - entry.start > windowMs) {
            hits.set(key, { count: 1, start: now });
            return next();
        }
        entry.count += 1;
        if (entry.count > max) {
            return res.status(429).render('error', { title: 'Too many attempts', message });
        }
        next();
    };
}

module.exports = { rateLimit };
