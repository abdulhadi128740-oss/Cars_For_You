const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { validateSignup, validateLogin } = require('../utils/validators');
const { safeNext } = require('../utils/text');
const { roleHome } = require('../middleware/auth');

function finishLogin(req, res, user, flash) {
    const destination = safeNext(req.body.next) || safeNext(req.session.returnTo) || roleHome(user);
    req.session.regenerate((error) => {
        if (error) return res.status(500).render('error', { title: 'Error', message: 'Could not start your session.' });
        req.session.userId = user._id.toString();
        req.session.csrf = require('crypto').randomBytes(24).toString('hex');
        if (flash) req.session.flash = flash;
        req.session.save(() => res.redirect(destination));
    });
}

async function showSignup(req, res) {
    res.render('signup', { title: 'Create account', values: { role: 'buyer' }, errors: [] });
}

async function signup(req, res) {
    const { errors, values } = validateSignup(req.body);
    if (errors.includes('__honeypot__')) return res.redirect('/login');
    const visibleErrors = errors.filter((error) => error !== '__honeypot__');
    if (visibleErrors.length) return res.status(400).render('signup', { title: 'Create account', values, errors: visibleErrors });

    const taken = await User.findOne({ $or: [{ email: values.email }, { username: values.email }] });
    if (taken) {
        return res.status(409).render('signup', {
            title: 'Create account',
            values,
            errors: ['An account with this email already exists.'],
        });
    }

    const password = await bcrypt.hash(req.body.password, 10);
    const user = await User.create({
        ...values,
        username: values.email,
        password,
        active: true,
    });
    finishLogin(req, res, user, { type: 'success', message: 'Your account is ready.' });
}

async function showLogin(req, res) {
    res.render('login', {
        title: 'Log in',
        errors: [],
        identity: '',
        next: safeNext(req.query.next) || safeNext(req.session.returnTo) || '',
    });
}

async function login(req, res) {
    const { errors, identity, password } = validateLogin(req.body);
    const next = safeNext(req.body.next);
    if (errors.length) {
        return res.status(400).render('login', { title: 'Log in', errors, identity, next });
    }
    const user = await User.findOne({ $or: [{ email: identity }, { username: identity }] });
    const matches = user && await bcrypt.compare(password, user.password);
    if (!matches) {
        return res.status(401).render('login', {
            title: 'Log in',
            errors: ['Email or password is incorrect.'],
            identity,
            next,
        });
    }
    if (user.active === false) {
        return res.status(403).render('login', {
            title: 'Log in',
            errors: ['This account is suspended. Contact the marketplace administrator.'],
            identity,
            next,
        });
    }
    delete req.session.returnTo;
    finishLogin(req, res, user);
}

function logout(req, res) {
    req.session.destroy(() => {
        res.clearCookie('carforyou.sid');
        res.redirect('/');
    });
}

module.exports = { showSignup, signup, showLogin, login, logout };
