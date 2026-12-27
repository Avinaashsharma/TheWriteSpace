/**
 * Handle unmatched routes with a JSON 404 response.
 */
export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Global JSON error handler matching the REST API requirement
 * that the server only returns JSON and never rendered HTML pages.
 */
export const errorHandler = (err, req, res, next) => {
  const clientErrorStatus = err.name === 'ValidationError' || err.name === 'CastError' ? 400 : 0;
  const statusCode =
    res.statusCode && res.statusCode !== 200
      ? res.statusCode
      : err.statusCode || err.status || clientErrorStatus || 500;

  res.status(statusCode).json({
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
