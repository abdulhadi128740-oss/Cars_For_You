const { safeNext } = require('../utils/text');

function roleHome(user) {
    if (!user) return '/';
    if (user.role === 'admin') return '/admin';
    if (user.role === 'seller') return '/seller';
    return '/';
}

function requireAuth(req, res, next) {
    if (req.user) return next();
    const nextUrl = safeNext(req.originalUrl);
    if (nextUrl) req.session.returnTo = nextUrl;
    return res.redirect('/login');
}

function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            const nextUrl = safeNext(req.originalUrl);
            if (nextUrl) req.session.returnTo = nextUrl;
            return res.redirect('/login');
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).render('error', {
                title: 'Access denied',
                message: 'This page is limited to a different account type.',
            });
        }
        next();
    };
}

function redirectIfAuth(req, res, next) {
    if (!req.user) return next();
    return res.redirect(roleHome(req.user));
}

module.exports = { roleHome, requireAuth, requireRole, redirectIfAuth };
