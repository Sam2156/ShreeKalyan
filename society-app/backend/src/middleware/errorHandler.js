import { isProd } from '../config/env.js';

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

// Central error handler: never exposes stack traces or database errors.
export function errorHandler(err, _req, res, _next) {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Request body too large' } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'BAD_JSON', message: 'Invalid JSON' } });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: { code: 'DUPLICATE', message: 'A record with these details already exists' } });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: { code: 'BAD_ID', message: 'Invalid identifier' } });
  }
  if (err.expose) {
    return res.status(err.status || 400).json({ error: { code: err.code || 'ERROR', message: err.message } });
  }
  console.error(err);
  res.status(500).json({
    error: { code: 'SERVER_ERROR', message: 'Something went wrong', ...(isProd ? {} : { detail: err.message }) },
  });
}
