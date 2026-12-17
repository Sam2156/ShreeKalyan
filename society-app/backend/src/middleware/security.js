import rateLimit from 'express-rate-limit';

const base = { standardHeaders: true, legacyHeaders: false };

export const apiLimiter = rateLimit({
  ...base, windowMs: 15 * 60 * 1000, limit: 600,
  message: { error: { code: 'RATE_LIMIT', message: 'Too many requests. Please try again later.' } },
});

export const authLimiter = rateLimit({
  ...base, windowMs: 15 * 60 * 1000, limit: 30,
  message: { error: { code: 'RATE_LIMIT', message: 'Too many attempts. Please try again in 15 minutes.' } },
});

// CSRF defence for cookie-based endpoints: browsers cannot send this header cross-site without CORS approval.
export function requireCsrfHeader(req, res, next) {
  if (req.get('x-requested-with') !== 'XMLHttpRequest') {
    return res.status(403).json({ error: { code: 'CSRF', message: 'Missing request header' } });
  }
  next();
}
