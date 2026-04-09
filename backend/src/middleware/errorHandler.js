function errorHandler(err, _req, res, _next) {
    console.error(err);

    const status = err.status || err.statusCode || 500;
    const message = status >= 500 ? 'Server error' : err.message;

    return res.status(status).json({
        error: message
    });
}

module.exports = errorHandler;
