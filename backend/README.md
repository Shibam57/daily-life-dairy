# LifeDiary backend — password login, no email verification

Express 5, Mongoose, MongoDB, Cloudinary and JWT. This is the backend-only release based on the previous LifeDiary login fix. The matching frontend is distributed separately. No Brevo, Nodemailer, SMTP, verification token or verification endpoint is needed.

## Local development

Use Node.js 22.12+ (backend supports Node 20+, frontend needs 20.19+ or 22.12+).

1. Extract the backend ZIP into a project directory.
2. Run `npm ci`.
3. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`). Fill in MongoDB, Cloudinary and separate randomly generated JWT secrets. Keep the existing MongoDB database name in your connection URI to retain accounts and notes.
4. Run `npm run dev`. Default port: 8000. Check `http://localhost:8000/api/v1/health`.
5. Extract the matching frontend ZIP into a `frontend` subfolder (or another local directory). Run `npm ci` and `npm run dev` there. Vite proxies API requests to port 8000; if you use another port set `API_PROXY_TARGET` accordingly. Leave `VITE_API_ORIGIN` empty for this proxy.

## Account behavior

- Signup still requires username, email, full name, password and avatar. Email is an identifier only; its format and uniqueness are checked but ownership is NOT verified.
- Successful signup returns HTTP 201 and `Account created successfully. You can now log in.`
- Log in immediately with the registered email or username and password. Existing pending accounts can also log in with their original password. Duplicate registration returns 409; no need to register again.
- Password hashing, token validation, HttpOnly cookies, refresh-token rotation, logout, password-change revocation, private note ownership and avatar validation remain in place.
- There is no email-based password recovery. Do not treat saved email addresses as proof of identity, or implement password reset based solely on them.

## Deployment

See `DEPLOY_RENDER.md`. The preferred production arrangement is one Render web service serving the frontend and API. The backend-only archive also runs independently with `SERVE_FRONTEND=false`, but separate-origin cookies may be blocked by browsers. Do not disable JWT checks or store refresh tokens in localStorage to bypass that problem.

## API routes

Base: `/api/v1`. Register and avatar update use multipart form data with file field `avatar`. Login, note mutations, password change and profile updates use JSON. All private routes require a valid access token (HttpOnly cookie or Bearer header). Refresh and logout accept the existing refresh cookie or explicit refresh token.

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Health check |
| POST | /users/register | Create account |
| POST | /users/login | Start session |
| POST | /users/refresh-token | Rotate refresh token |
| POST | /users/logout | End session |
| GET | /users/profile | Current user |
| PATCH | /users/update-account | Update username/fullname |
| PUT | /users/update-avatar/:userId | Update own avatar |
| POST | /users/change-password | Change password |
| GET | /notes/get-notes | Paginated notes |
| GET | /notes/search-notes | Search own notes |
| GET | /notes/get-note/:noteId | Own note |
| POST | /notes/add-note | Create note |
| PUT | /notes/update-note/:noteId | Update own note |
| PATCH | /notes/update-pinned/:noteId | Pin/unpin own note |
| DELETE | /notes/delete-note/:noteId | Delete own note |

## Existing database

Old `isVerified`, `verificationToken` and `verificationTokenExpiresAt` fields are no longer used and are excluded from API serialization. They are not automatically deleted from existing records; no data migration is required for login. To optionally remove them permanently, first back up the database and confirm it is the LifeDiary users collection, then execute in mongosh:

```js
use diaryDB
db.users.updateMany({}, { $unset: { isVerified: "", verificationToken: "", verificationTokenExpiresAt: "" } })
```

This is optional and irreversible without a backup. Existing user documents, passwords, avatars and notes remain otherwise unchanged. Old verification indexes may remain; no indexes are automatically dropped. Do not delete the users collection. If returning to an older version, it would require a separate migration.

## Tests

`npm run check` and `npm test`. The controller tests mock MongoDB, JWT and Cloudinary; three real dependency tests run after `npm ci`. See `TEST_RESULTS.txt` for the actual verification performed. `npm audit` and live browser/database/upload tests should be run in your own deployment environment.

Never upload `.env` or real credentials to GitHub. Rotate previously exposed keys and secrets. If the Brevo key is no longer used by any application, revoke it in Brevo.
