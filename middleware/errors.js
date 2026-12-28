function notFound(req, res) {
    res.status(404).render('error', {
        title: 'Page not found',
        message: 'That page does not exist or the listing is no longer available.',
    });
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);
    let status = err.status || 500;
    let message = err.message || 'Something went wrong. Please try again.';

    if (err.name === 'MulterError') {
        status = 400;
        if (err.code === 'LIMIT_FILE_SIZE') message = 'Each image must be 3 MB or smaller.';
        else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') message = 'You can upload up to 6 images.';
        else message = 'The upload could not be processed.';
    } else if (err.message === 'UNSUPPORTED_IMAGE') {
        status = 400;
        message = 'Upload JPG, PNG, or WebP images only.';
    } else if (err.name === 'CastError') {
        status = 404;
        message = 'That record could not be found.';
    } else if (err.name === 'ValidationError') {
        status = 400;
        message = Object.values(err.errors).map((item) => item.message).join(' ');
    } else if (status >= 500) {
        console.error(err);
        message = 'Something went wrong. Please try again.';
    }

    if (req.accepts('html')) {
        return res.status(status).render('error', { title: 'Error', message });
    }
    return res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
