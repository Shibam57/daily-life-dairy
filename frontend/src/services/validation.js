export const AVATAR_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp';
export function avatarError(file) {
  if (!file) return '';
  if (!AVATAR_ACCEPT.split(',').includes(file.type)) return 'Choose a JPEG, PNG, GIF or WebP image.';
  if (!file.size || file.size > 10 * 1024 * 1024) return 'Image must be nonempty and at most 10 MB.';
  return '';
}
export function passwordError(password, min = 6) {
  return password.length < min || !password.trim() || new TextEncoder().encode(password).length > 72
    ? `Password must be at least ${min} characters and at most 72 UTF-8 bytes.` : '';
}
export function noteErrors({ title, description }) {
  const errors = {};
  if (title.trim().length < 3 || title.trim().length > 50) errors.title = 'Title must be 3–50 characters.';
  if (!description.trim() || description.trim().length > 50000) errors.description = 'Description must be 1–50,000 characters.';
  return errors;
}
export function accountError({ username, fullname }) {
  if (username.trim().length < 3 || username.trim().length > 50) return 'Username must be 3–50 characters.';
  if (fullname.trim().length < 3 || fullname.trim().length > 100) return 'Full name must be 3–100 characters.';
  return '';
}
