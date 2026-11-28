const ApiError = require('./ApiError');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function text(value, name, min = 1, max = 200) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    throw new ApiError(400, `${name} must be ${min}-${max} characters`);
  }
  return value.trim();
}
function email(value) {
  const result = text(value, 'Email', 3, 254).toLowerCase();
  if (!EMAIL.test(result)) throw new ApiError(400, 'Invalid email address');
  return result;
}
function password(value, name = 'Password', min = 6) {
  if (typeof value !== 'string' || value.length < min || !value.trim() || Buffer.byteLength(value) > 72) {
    throw new ApiError(400, `${name} must be at least ${min} characters and at most 72 UTF-8 bytes`);
  }
  return value;
}
function boolean(value, name = 'isPinned') {
  if (typeof value !== 'boolean') throw new ApiError(400, `${name} must be a boolean`);
  return value;
}
function integer(value, name, min, max) {
  if ((typeof value !== 'string' && typeof value !== 'number') || !/^\d+$/.test(String(value))) throw new ApiError(400, `Invalid ${name}`);
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new ApiError(400, `${name} must be between ${min} and ${max}`);
  return n;
}
function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function objectId(value, name = 'ID') {
  if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value)) throw new ApiError(400, `Invalid ${name}`);
  return value;
}
module.exports = { text, email, password, boolean, integer, escapeRegex, objectId };
