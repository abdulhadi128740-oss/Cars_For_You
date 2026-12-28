const express = require('express');
const asyncH = require('../utils/async');
const { requireAuth, requireRole, redirectIfAuth } = require('../middleware/auth');
const { verifyCsrf } = require('../middleware/csrf');
const { upload } = require('../middleware/upload');
const { rateLimit } = require('../middleware/rateLimit');

const auth = require('../controllers/authController');
const profile = require('../controllers/profileController');
const vehicles = require('../controllers/vehicleController');
const seller = require('../controllers/sellerController');
const inquiries = require('../controllers/inquiryController');
const wishlist = require('../controllers/wishlistController');
const messages = require('../controllers/messageController');
const notifications = require('../controllers/notificationController');
const reports = require('../controllers/reportController');
const admin = require('../controllers/adminController');
const services = require('../controllers/serviceController');
const pages = require('../controllers/pageController');

const router = express.Router();
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, max: 8, message: 'Too many login attempts. Wait 15 minutes and try again.' });
const signupLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many accounts were created from this network. Try again later.' });

router.get('/', asyncH(vehicles.home));
router.get('/vehicles', asyncH(vehicles.list));
router.get('/vehicles/:id', asyncH(vehicles.detail));
router.get('/about', pages.about);
router.get('/contact', asyncH(reports.showContact));
router.post('/contact', verifyCsrf, asyncH(reports.sendContact));

router.get('/signup', redirectIfAuth, asyncH(auth.showSignup));
router.post('/signup', signupLimit, verifyCsrf, asyncH(auth.signup));
router.get('/login', redirectIfAuth, asyncH(auth.showLogin));
router.post('/login', loginLimit, verifyCsrf, asyncH(auth.login));
router.post('/logout', verifyCsrf, auth.logout);

router.get('/profile', requireAuth, profile.show);
router.post('/profile', requireAuth, verifyCsrf, asyncH(profile.update));

router.get('/wishlist', requireAuth, asyncH(wishlist.index));
router.post('/wishlist/:id', requireAuth, verifyCsrf, asyncH(wishlist.toggle));

router.get('/inquiries', requireAuth, asyncH(inquiries.mine));
router.post('/vehicles/:id/inquiries', requireAuth, verifyCsrf, asyncH(inquiries.create));

router.get('/messages', requireAuth, asyncH(messages.inbox));
router.post('/vehicles/:id/messages', requireAuth, verifyCsrf, asyncH(messages.start));
router.get('/messages/:id', requireAuth, asyncH(messages.show));
router.post('/messages/:id', requireAuth, verifyCsrf, asyncH(messages.reply));

router.get('/notifications', requireAuth, asyncH(notifications.index));
router.post('/notifications/read', requireAuth, verifyCsrf, asyncH(notifications.readAll));
router.get('/notifications/:id', requireAuth, asyncH(notifications.open));

router.post('/vehicles/:id/reports', requireAuth, verifyCsrf, asyncH(reports.create));
router.post('/compare', verifyCsrf, asyncH(vehicles.addCompare));
router.get('/compare', asyncH(vehicles.showCompare));
router.post('/compare/:id/remove', verifyCsrf, asyncH(vehicles.removeCompare));

router.get('/seller', requireRole('seller'), asyncH(seller.dashboard));
router.get('/seller/vehicles/new', requireRole('seller'), seller.showCreate);
router.post('/seller/vehicles', requireRole('seller'), upload.array('images', 6), verifyCsrf, asyncH(seller.create));
router.get('/seller/vehicles/:id/edit', requireRole('seller'), asyncH(seller.showEdit));
router.post('/seller/vehicles/:id', requireRole('seller'), upload.array('images', 6), verifyCsrf, asyncH(seller.update));
router.post('/seller/vehicles/:id/availability', requireRole('seller'), verifyCsrf, asyncH(seller.setAvailability));
router.post('/seller/vehicles/:id/delete', requireRole('seller'), verifyCsrf, asyncH(seller.remove));
router.get('/seller/inquiries', requireRole('seller'), asyncH(inquiries.sellerInbox));
router.post('/seller/inquiries/:id', requireRole('seller'), verifyCsrf, asyncH(inquiries.respond));

router.get('/admin', requireRole('admin'), asyncH(admin.dashboard));
router.get('/admin/users', requireRole('admin'), asyncH(admin.users));
router.post('/admin/users/:id', requireRole('admin'), verifyCsrf, asyncH(admin.updateUser));
router.get('/admin/listings', requireRole('admin'), asyncH(admin.listings));
router.post('/admin/listings/:id', requireRole('admin'), verifyCsrf, asyncH(admin.moderate));
router.get('/admin/reports', requireRole('admin'), asyncH(reports.adminList));
router.post('/admin/reports/:id/resolve', requireRole('admin'), verifyCsrf, asyncH(reports.resolve));
router.post('/admin/contacts/:id/read', requireRole('admin'), verifyCsrf, asyncH(reports.readContact));

router.get('/service/:id', asyncH(services.show));
router.post('/service/add/:id', requireAuth, verifyCsrf, asyncH(services.add));

router.get('/add', requireAuth, (req, res) => {
    if (req.user.role === 'seller') return res.redirect('/seller/vehicles/new');
    return res.status(403).render('error', { title: 'Access denied', message: 'Only seller accounts can register a vehicle.' });
});
router.get('/edit/:id', requireAuth, (req, res) => {
    if (req.user.role === 'seller') return res.redirect(`/seller/vehicles/${req.params.id}/edit`);
    return res.redirect('/seller');
});

module.exports = router;
