# Latest fixes

- `src/app.js`, `src/index.js`, `scripts/build-frontend.js`: combined same-origin React and Express deployment with startup validation and API-first route handling. Avoids third-party cookie dependence; original API paths remain intact.
- `frontend/src/services/api.js`, `frontend/src/services/session.js`, `frontend/src/pages/Login.jsx`: serialize login with any in-flight refresh, verify the authenticated profile using cookies, and only navigate after the correct account is confirmed. Clear error if the browser does not establish a session.
- `src/models/user.model.js`, `src/controllers/user.controller.js`, `src/middlewares/auth.middleware.js`, `src/utils/accountVerification.js`: restore false default, explicitly create pending accounts, reject legacy accidentally verified accounts with pending tokens, recover them via matching registration retry and revoke old sessions.
- `src/utils/sendEmail.js`: trim Brevo credentials, use HTTPS and safe failure hints; invalid or revoked API key still needs replacement in Render.
- Removed unused Nodemailer dependency from package.json and lockfile; updated tests and configuration. No secret .env included; .gitignore and example restored.
- Deployment instructions: DEPLOY_RENDER.md. Previous backend corrections: PREVIOUS_FIXES.md (historical, includes obsolete SMTP references).
