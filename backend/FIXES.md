# Changes in this release

- Removed email delivery utility, verification utility, verification endpoint, verification token generation/expiry and verification checks on login, refresh and protected routes.
- Removed verification schema fields and index declaration. Legacy field names remain only in the serialization denylist, regression tests and migration instructions so stale fields cannot leak.
- Registration saves a normal account, rejects duplicate email/username with 409, cleans up the avatar on database failure, and returns an immediate-login success response.
- Existing users with pending email verification may authenticate with their original password; no data is modified solely to mark users verified.
- Removed Brevo environment placeholders and tests. Dependencies already contained no SMTP client.
- Retained prior JWT, bcrypt, CORS, Cloudinary, private-note access, rate-limiting and same-origin frontend build support.
- Matching separate frontend archive removes verification page/route, verification-specific notices and resend language; signup requires an avatar and leads to login.
- Security trade-off: anyone can register with an available email address without proving ownership. No email password recovery exists. Password and session authentication remain enforced.
