import { badRequest } from './AppError.js';

export const MAX_FILE_BYTES = 3 * 1024 * 1024;

const SIGNATURES = [
  { mime: 'application/pdf', ext: 'pdf', test: (b) => b.subarray(0, 5).toString('latin1') === '%PDF-' },
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
];

// The real type is decided from the file's own bytes, never from the name or the browser's claim.
export function readUpload({ filename, dataBase64 }) {
  const cleaned = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
  if (!/^[A-Za-z0-9+/=\s]+$/.test(cleaned)) throw badRequest('Invalid file data');
  const buf = Buffer.from(cleaned, 'base64');
  if (buf.length === 0) throw badRequest('Empty file');
  if (buf.length > MAX_FILE_BYTES) throw badRequest('File is too large (maximum 3 MB)');
  const type = SIGNATURES.find((s) => s.test(buf));
  if (!type) throw badRequest('Only PDF, JPG or PNG files are allowed');
  const base = String(filename || 'bill').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\.[^.]*$/, '').slice(0, 60) || 'bill';
  return { buffer: buf, mime: type.mime, size: buf.length, filename: `${base}.${type.ext}` };
}
