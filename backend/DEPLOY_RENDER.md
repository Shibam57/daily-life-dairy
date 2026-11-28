# Deploy LifeDiary without email verification

The recommended configuration uses one Render web service to avoid the previous third-party-cookie login redirect problem. Both ZIPs are supplied separately. No Brevo account or email API is required.

## Option A — Recommended: one Render web service

1. In your backend Git repository, replace the backend files with this backend ZIP. Remove obsolete tracked files `src/utils/sendEmail.js`, `src/utils/accountVerification.js`, `test/brevo.test.js` and old verification documentation if present. Extract the matching frontend ZIP into the repository's `frontend/` directory, replacing the old frontend files. Remove the obsolete `frontend/src/pages/VerifyEmail.jsx` if present. Do not overwrite your local `.env` with placeholder values or commit it.
2. Set the Render Web Service root directory to the backend project root (the directory containing `package.json`, `src/`, and `frontend/`).
3. Build command: `npm ci --include=dev && npm ci --prefix frontend --include=dev && npm run build:frontend`
4. Start command: `npm start`
5. Health check path: `/api/v1/health`
6. Keep the existing MongoDB, Cloudinary and JWT secrets. Set these Render environment values:

```env
NODE_ENV=production
CLIENT_URL=https://daily-life-dairy.onrender.com
CORS_ORIGIN=https://daily-life-dairy.onrender.com
COOKIE_SAME_SITE=lax
TRUST_PROXY=1
SERVE_FRONTEND=true
FRONTEND_DIST=frontend/dist
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
```

Use Render's assigned `PORT` (or your existing working port). Use Node 22.12+ via your service's Node configuration. Remove unused `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` and any old `SMTP_*` variables. `build:frontend` forces a relative API origin. Commit the changes (inspect `git status` to ensure secrets are not included) and redeploy. Open `https://daily-life-dairy.onrender.com/login` — not the old static site. Existing pending accounts should be able to log in with their correct password.

## Option B — Backend only, separate frontend deployment

If you deploy only the backend ZIP without a frontend folder, use build command `npm ci`, start command `npm start`, `SERVE_FRONTEND=false` and remove `FRONTEND_DIST`. Use:

```env
NODE_ENV=production
CLIENT_URL=https://dailylifedairyshibam.onrender.com
CORS_ORIGIN=https://dailylifedairyshibam.onrender.com
COOKIE_SAME_SITE=none
TRUST_PROXY=1
SERVE_FRONTEND=false
```

Deploy the matching frontend ZIP as a Static Site with `npm ci && npm run build` and publish directory `dist`. Set `VITE_API_ORIGIN=https://daily-life-dairy.onrender.com` and add the SPA rewrite `/*` to `/index.html`. Browser third-party-cookie restrictions may still prevent login in this arrangement; use Option A for a reliable same-origin architecture. Do not set CORS to `*`.

## Smoke test

- Health endpoint returns JSON success.
- Register a new test user with an image; response 201 and no email message.
- Log in with that user (or an existing pending user), open notes, reload, create/edit/pin/delete a test note, and log out.
- In DevTools Network check login and profile return 200, and refresh succeeds when needed. Clear old site cookies once after changing origins. Do not share cookie values or JWTs.

No live deployment was performed while preparing these archives. Full dependency installation and production build need to be verified on Render or locally.
