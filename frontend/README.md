# Combined deployment note

For this revision, use the root `DEPLOY_RENDER.md`. The root `npm run build:frontend` forces relative API URLs for same-origin hosting, and the login page now verifies the cookie-backed profile before redirecting. The following original frontend README also describes optional separate hosting.

# LifeDiary / notes.life — corrected frontend

React 19 + Vite 7 + Tailwind CSS 4, React Router, Axios, Framer Motion and React Toastify. Original branding, page paths and primary design retained. This source is aligned with `LifeDiary_Backend_Fixed.zip`, the corrected Express/Mongoose backend; it does not include the backend or credentials.

## Local setup

Use Node.js 22.12+ (a supported LTS is recommended; Vite also supports Node 20.19+). Extract this ZIP to a folder called `frontend` next to `lifediary-backend` if you plan to serve the built app from Express.

1. Configure the corrected backend's `.env`: `PORT=8000`, `CLIENT_URL=http://localhost:5173`, `CORS_ORIGIN=http://localhost:5173`, `NODE_ENV=development`, `COOKIE_SAME_SITE=lax`, and your own MongoDB, JWT, Cloudinary and SMTP credentials. Start the backend with `npm ci` and `npm run dev` in its directory.
2. In the frontend directory:

   ```bash
   npm ci
   npm run dev
   ```

   Vite proxies `/api/v1` to `http://localhost:8000` by default. Open the exact localhost URL printed by Vite (normally `http://localhost:5173`). Avoid mixing `localhost` and `127.0.0.1` or changing ports without updating the backend origins and email URL.
3. Optional: copy `.env.example` to `.env` (`Copy-Item .env.example .env` in PowerShell, `cp .env.example .env` in macOS/Linux) and set `API_PROXY_TARGET` if your backend uses another local port. Leave `VITE_API_ORIGIN` blank for the proxy/same-origin mode. No secrets belong in frontend environment variables.

## Build, tests, and deployment

```bash
npm test       # dependency-free unit tests for validation and refresh coordination
npm run lint   # ESLint, after installing dependencies
npm run build  # produces dist/
npm run preview
npm audit      # requires registry access; review advisories before deploying
```

Recommended production setup: serve the frontend and API from the same HTTPS origin. The corrected Express backend serves `../frontend/dist` automatically if it exists at backend startup; alternatively set `FRONTEND_DIST` to the built folder. Set production `CLIENT_URL` and `CORS_ORIGIN` to the deployed frontend origin, use `NODE_ENV=production`, and keep `COOKIE_SAME_SITE=lax` for same-site deployments. Build the frontend before starting/restarting the backend. Do not deploy the Vite dev server.

If hosting separately, configure your host to route `/api/v1/*` to the backend and rewrite non-file frontend routes to `index.html`. Or set `VITE_API_ORIGIN=https://your-api.example.com` at build time (without `/api/v1`), rebuild, and configure backend CORS for the exact frontend origin. Cross-site cookies may require `COOKIE_SAME_SITE=none`, HTTPS, and browser support for third-party cookies; same-origin deployment is more reliable. Vite's development proxy is not included in the production build. For `npm run preview` on port 4173, allow that origin and set `CLIENT_URL` accordingly when testing verification emails.

## User workflow

- Signup: username, email, full name, password, and JPEG/PNG/GIF/WebP avatar (max 10 MiB). To resend verification, use the same credentials; an avatar is optional on retry. Signup does not mark email verified.
- Open the verification link from email, then click **Verify email**. This explicit step avoids consuming a single-use token twice through React StrictMode. Then log in with username or email and password. Usernames containing `@` are interpreted as email by this form; use the account email in that case.
- Notes: create, read, edit, delete, pin/unpin, search, and browse pages of 20. Pinned notes sort first. Use the previous/next controls; the backend supplies arrays without a total count, so an exactly full last page can lead to an empty next page.
- Profile loads from the authenticated server account even on direct navigation or reload. Avatar and account edits update the shared profile. Changing password requires a fresh login. Logout requires a successful backend response; retry if the connection fails.
- Browser authentication uses HttpOnly cookies, not localStorage tokens. The API client attempts one refresh and retry on a protected 401, coalesces concurrent refreshes in the same tab, and serializes refresh across tabs where Web Locks are supported. The backend is responsible for authorization. Independent sessions in different browser tabs/devices follow the backend's one-active-refresh-session behavior.

## Manual end-to-end checklist (requires working backend)

- Register a new account with an image, verify from email, attempt reused/expired verification link, and resend verification.
- Log in using email and username independently; check invalid credentials and unverified account feedback.
- Reload `/home`, `/profile`, `/update-account`, and a note detail route; verify direct protected routes redirect guests.
- Create/edit/delete notes, test title boundaries and blank descriptions, pin/unpin without navigation, create more than 20 notes, search literal punctuation, test zero matches and clear search.
- Verify profile name/avatar changes persist after reload, invalid file rejection, password change then fresh login, and logout from both navigation and profile.
- Expire an access cookie and verify refresh; expire/revoke the refresh cookie and verify login redirect. Simulate network errors and retry. Verify private data is inaccessible when signed out.
- Test mobile layout, keyboard operation, reduced motion, production build and host SPA routing.

## Verification limitations

The creation environment could not reach the npm registry (`EAI_AGAIN`); `npm ci --offline` also failed because packages were not cached. The original dependency versions and lockfile were retained (project name and Node engine metadata updated). Syntax/transpilation and local imports were checked using a preinstalled TypeScript compiler, and all dependency-free tests passed. Full Vite production build, ESLint execution, browser rendering, npm audit, and live backend integrations were not verified. See `FIXES.md` and `TEST_RESULTS.txt`.
