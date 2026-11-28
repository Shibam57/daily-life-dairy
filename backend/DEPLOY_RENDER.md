# LifeDiary: fix the login redirect loop on Render

## Why the loop happens

The screenshots show successful login followed by 401 on the protected notes and refresh endpoints. The original frontend calls a different `onrender.com` host and depends on HttpOnly cookies. The uploaded backend `.env` omitted `COOKIE_SAME_SITE` and `NODE_ENV`; its cookie helper defaults to Lax. This configuration cannot support cross-site XHR cookies when those hosts are separate sites. Even `SameSite=None; Secure` can fail with browser third-party-cookie restrictions. The actual deployed cookie attributes and browser blocking reason were not supplied, so the precise live cause is not confirmed.

This revision uses one Render Web Service for React + Express, removing the cross-site cookie dependency. It does not use localStorage or disable authentication. The supplied backend source is the latest uploaded `backend(3).zip`; the React source is the earlier `LifeDiary_Frontend_Fixed.zip`, with the login flow updated. Merge any later frontend changes you made separately before deployment.

## Deploy on your existing backend Web Service

1. Extract the ZIP. Copy its contents into the backend GitHub repository's configured root, including the `frontend/` folder. Keep the actual `.env` out of Git. The repository root used by Render must contain `package.json`, `src/`, `scripts/` and `frontend/package.json`.
2. Open Render -> `daily-life-dairy` Web Service -> Settings. Set the commands below (use Node 22.12+ or a supported newer LTS).

Build Command:
```
npm ci --include=dev && npm ci --prefix frontend --include=dev && npm run build:frontend
```

Start Command:
```
npm start
```

Health Check Path: `/api/v1/health`.

3. In that SAME Web Service's Environment, set:

```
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

Keep `PORT=5000` if already working, or remove the custom override and use Render's assigned PORT. Keep the MongoDB, Cloudinary and Brevo environment variables, using new active credentials where the originals have been shared. Generate two different JWT secrets with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"` (run twice). Rotating JWT secrets signs existing sessions out. `VITE_API_ORIGIN` should be unset/empty; the combined build script forces this even if an old value exists. Do not put API secrets in Vite variables.

4. Commit/push to your backend repository and deploy. The backend startup fails clearly if SERVE_FRONTEND=true and the build is missing. Once the deploy succeeds, open **https://daily-life-dairy.onrender.com/login**. Do NOT continue using the previous static-site URL for this setup. You can leave that service running, or configure a redirect to the new app after testing. No separate frontend deployment or external Render rewrite is needed. New verification emails use the new application URL.

## Verify in Chrome

- Visit `https://daily-life-dairy.onrender.com/api/v1/health` (JSON success).
- Visit `https://daily-life-dairy.onrender.com/login` (React form, not JSON).
- Clear old site cookies; sign in with a verified account. In Network, the login and profile should both be 200, followed by get-notes 200. API request URL must use the same host as the address bar. Under Application -> Cookies, check `accessToken` and `refreshToken` are present, HttpOnly, Secure, SameSite=Lax. Never share cookie values.
- Reload `/home`; confirm profile and notes load. After the access token expires, a protected request should trigger refresh 200 and retry 200. Test logout and re-login. The refresh token rotates and the backend retains one active refresh session per account; another login may replace the previous refresh session.
- To test registration, create a new account with a real email and avatar; verify via email before logging in. If you created a user when the schema defaulted isVerified to true, a remaining verification token now prevents login. Re-submit registration using the original username, email and password (avatar optional) to safely reset the pending status and resend. The database is not modified in bulk. Previously verified users without a pending token keep their access. Existing accounts manually marked verified with the token also removed cannot be automatically distinguished from genuinely verified accounts; audit them yourself after backing up the database.

## Separate Brevo 401 issue

The code trims the API key and logs safe, categorized provider failures. The screenshot shows Brevo returning 401 Unauthorized. Code cannot repair revoked/invalid credentials or account restrictions. Generate a replacement restricted transactional-email key if needed, store it as BREVO_API_KEY and use a verified sender as BREVO_SENDER_EMAIL. Ensure transactional sending is enabled and IP restrictions permit Render outbound IPs. Redeploy and check logs. No SMTP settings are needed. The old SMTP app password should be revoked if not used elsewhere.

## Security and test limitations

Your input ZIP contained a real `.env`, excluded from output. Rotate secrets that were shared (MongoDB, JWT, Cloudinary, Brevo, old SMTP). Back up MongoDB first. No live infrastructure, accounts or database records were modified during this review. Dependency installation/build and browser integration could not be verified in the local tool environment. See TEST_RESULTS.txt. Do not assume the production issue is fully resolved until the above tests pass.
