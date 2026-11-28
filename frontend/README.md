# LifeDiary frontend — no email verification

React + Vite frontend for the matching LifeDiary backend release. Signup requires username, email, full name, password and avatar; successful registration redirects to login immediately. Email is not verified. The old verification page, notices and resend workflow are removed. The original visual design and notes/profile features are retained.

## Local development

Use Node 22.12+ (or 20.19+). Start the backend on port 8000. Run `npm ci` and `npm run dev` here. Vite proxies API calls to `http://localhost:8000`; change `API_PROXY_TARGET` if needed. Leave `VITE_API_ORIGIN` blank locally.

## Production (recommended)

Extract this archive into the backend repository's `frontend/` directory. Follow the backend `DEPLOY_RENDER.md`. The combined build forces relative API URLs and keeps cookie authentication same-origin. If updating an old checkout, remove `src/pages/VerifyEmail.jsx` if it still exists.

For a standalone static deployment set `VITE_API_ORIGIN` to the HTTPS backend origin, use `npm ci && npm run build`, publish `dist`, and configure an SPA rewrite to `/index.html`. Cross-site browser cookie blocking can cause login failures, so the combined deployment is preferred.

## Checks

Run `npm test`, `npm run lint`, `npm run build`, and test registration/login/refresh/profile and private notes in a browser. No API secrets belong in this frontend. See `TEST_RESULTS.txt` for checks performed when packaging.
