# LifeDiary Backend — corrected edition

A standalone Express 5 / Node.js / Mongoose REST API for private diary notes, user accounts, email verification and Cloudinary avatars. The original `/api/v1/users` and `/api/v1/notes` paths, CommonJS modules and `{statusCode, data, message, success}` success envelope are retained. Errors use `{success, message, errors, data}`.

## 1. Set up and run

Requirements: Node.js 20+ (prefer a supported LTS), npm, MongoDB (local or Atlas), Cloudinary and an SMTP account for registration/avatar functions.

```bash
npm ci
```

Copy `.env.example` to `.env`:

```bash
# macOS/Linux
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Generate two separate secrets (run twice):

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Fill `.env` with your own **new** values. Set `MONGODB_URL` to your database, `CLIENT_URL` to your frontend origin, and `CORS_ORIGIN` to your allowed frontend origin(s), comma-separated if necessary. Set the Cloudinary and SMTP credentials. Gmail SMTP uses an app password, not your normal account password; a custom SMTP server may be configured with `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, and `SMTP_FROM`. Access/refresh expiries must have explicit units (e.g. `15m`, `7d`).

```bash
npm run dev      # development (nodemon)
npm start        # standard Node process
npm run check    # syntax checks
npm test         # automated regression tests
npm audit        # dependency advisories, requires registry access
```

Default server: `http://localhost:8000`. Health endpoint: `GET /api/v1/health` (HTTP server liveness; not a DB readiness check). MongoDB must connect and required indexes must initialize before the server listens.

The API works without the frontend. If the built frontend exists at `../frontend/dist` relative to the backend directory, it is served automatically; override with `FRONTEND_DIST`. Build the frontend separately. The original postinstall frontend build was removed so a backend-only ZIP can be installed independently. No live credentials, node_modules, or old public upload files are included.

## 2. API reference

Base URL: `http://localhost:8000/api/v1`. Protected endpoints accept `Authorization: Bearer <accessToken>` or the access-token cookie. Explicit Authorization takes precedence. For cookie-based frontend calls, use `credentials: 'include'` (fetch) or `withCredentials: true` (Axios).

### Users — `/users`

| Method | Endpoint | Authentication | Body / params |
|---|---|---|---|
| POST | `/register` | No | multipart: username, email, fullname, password, avatar |
| GET | `/verify-email/:token` | No | 64-character token from verification link |
| POST | `/login` | No | username **or** email, password; if both identifiers are supplied, both must match |
| POST | `/refresh-token` | Refresh token | JSON `{refreshToken}` or cookie |
| POST | `/logout` | Access/refresh token if available | optional `{refreshToken}`; clears cookies even if token is expired |
| GET | `/profile` | Access | — |
| POST | `/change-password` | Access | currentPassword, newPassword, confirmNewPassword |
| PATCH | `/update-account` | Access | username and/or fullname |
| PUT | `/update-avatar/:userId` | Access | multipart `avatar`; must be the authenticated user's ID |

New registration returns HTTP 201; verification resend returns HTTP 200. First registration requires an avatar (JPEG, PNG, GIF, WebP; maximum 10 MiB). If email delivery fails or the link expires, resubmit registration with the **same email, username and password** to resend a verification link. No avatar is required for this retry. Existing pending details are not overwritten; mismatching credentials return 409. Links expire after 24 hours and are single-use.

The verification email points to `${CLIENT_URL}/verify-email/:token` as in the original backend. The frontend should extract the token and call `GET /api/v1/users/verify-email/:token`. If testing without a frontend, copy the token from the email and call that API URL directly.

Login and refresh return accessToken/refreshToken in the JSON `data` object for compatibility with the existing frontend, and set HttpOnly cookies. For a browser, prefer the cookie flow and avoid storing refresh tokens in JavaScript-accessible storage. Refresh tokens rotate on each successful refresh: replace stored tokens with the returned tokens, and avoid sending simultaneous refresh requests. The backend allows one active refresh-token session per account; logout/password changes revoke all current access tokens for that account. After changing the password, log in again. Logout is idempotent; if no valid credentials are supplied it clears local cookies without changing another user's session.

### Notes — `/notes` (all require access token)

| Method | Endpoint | Body / query |
|---|---|---|
| POST | `/add-note` | title, description, optional isPinned |
| PUT | `/update-note/:noteId` | Any of title, description, isPinned |
| DELETE | `/delete-note/:noteId` | — |
| PATCH | `/update-pinned/:noteId` | `{ "isPinned": true }` or `false` |
| GET | `/get-notes` | page, limit, query, sortBy, sortType |
| GET | `/search-notes` | query (required), page, limit, sortBy, sortType |
| GET | `/get-note/:noteId` | — |

Titles: 3–50 characters. Descriptions: 1–50,000 characters. `isPinned` must be a JSON boolean, not a string. Pagination defaults to page 1 and limit 10, max limit 100, max page 1,000,000. Sort fields: `createdAt`, `updatedAt`, `title`, `isPinned`; sort direction `asc` or `desc`. Search is case-insensitive literal text across title and description (not a raw regular expression). List/search retain array data, and empty results return HTTP 200 with `data: []`. Creating a note returns 201 instead of the original 200. Existing note routes are unchanged. Requests for absent or another user's notes both return 404 to avoid revealing whether a private note exists. Note list/detail owner data includes only the owner's ID, username, fullname and avatar; search retains the original owner ID shape.

## 3. Migration / deployment checklist

- **Rotate the credentials from the original archive:** MongoDB database user password, Cloudinary API secret, SMTP app password, and both JWT secrets. Do not reuse the old `.env`. If it was committed to Git, remove it from history as appropriate and rotate secrets regardless. Never commit the new `.env`.
- Back up your MongoDB database before deployment. Model names (`User`, `Data`) and original document fields are retained; the new fields are additive. A unique username index is now enforced, in addition to email. If the existing database contains duplicate usernames, resolve those duplicates before startup. For example, inspect `db.users.aggregate([{ $group: { _id: '$username', count: { $sum: 1 } } }, { $match: { count: { $gt: 1 } } }])` in mongosh. Do not delete accounts automatically.
- Existing access/refresh tokens lack the new token type/version claims and must be replaced by a fresh login. Existing verified accounts do not need to register again. Old verification links without an expiry are invalid; resend registration using the original credentials. Existing avatars are retained. Old avatar cleanup uses a stored public ID or a recognizable standard Cloudinary URL from the configured cloud; nonstandard legacy URLs may need manual cleanup.
- For production set `NODE_ENV=production`, use HTTPS, and set the correct client/CORS origins. `COOKIE_SAME_SITE=lax` is the default (works for same-site frontends). For a truly cross-site HTTPS frontend, use `COOKIE_SAME_SITE=none` and verify browser third-party-cookie support; the backend enforces allowed browser origins. Prefer same-site deployments. Configure `TRUST_PROXY` only when the specified proxy hop count is accurate.
- Rate limiting is process-local and IP-based; deploy a shared rate limiter/gateway for multi-instance or high-traffic production. Image signature checks are basic; Cloudinary performs actual image processing. Avatar cleanup is best-effort if the provider is unavailable.
- This archive includes only the backend, so the actual frontend's handling of 201, empty lists, refresh rotation, and login-after-password-change should be checked. No changes were made to your frontend or live data.

## 4. Validation and testing

The creation environment could not reach npm's registry (DNS `EAI_AGAIN`), and no dependency tarballs were cached. The lockfile was regenerated offline from existing lock metadata. Syntax checks and dependency-free unit/controller regression tests were run; controller tests stub database and external providers. Three tests using real Express, JWT and Mongoose are included and skip until dependencies are installed. A live MongoDB/Cloudinary/SMTP end-to-end test and npm vulnerability audit have not been performed. See `FIXES.md` for the detailed changes and manual test checklist.
