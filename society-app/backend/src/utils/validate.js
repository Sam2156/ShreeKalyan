import { badRequest } from './AppError.js';

// Strict allow-listed validation: unknown keys are rejected by the schemas (.strict()).
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const first = result.error.issues[0];
    return next(badRequest(`${first.path.join('.') || 'input'}: ${first.message}`, 'VALIDATION'));
  }
  req[source] = result.data;
  next();
};
