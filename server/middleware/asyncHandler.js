/**
 * Wraps an async route handler so rejected promises (e.g. a dropped DB
 * connection) are passed to Express's error middleware instead of crashing
 * the process with an unhandled rejection.
 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
