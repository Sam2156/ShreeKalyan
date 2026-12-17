export class AppError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}
export const badRequest = (m, c) => new AppError(400, m, c);
export const unauthorized = (m = 'Authentication required', c = 'UNAUTHENTICATED') => new AppError(401, m, c);
export const forbidden = (m = 'You do not have permission to do this', c = 'FORBIDDEN') => new AppError(403, m, c);
export const notFound = (m = 'Not found') => new AppError(404, m, 'NOT_FOUND');
export const conflict = (m) => new AppError(409, m, 'CONFLICT');
