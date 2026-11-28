# Backend review and repair report

## Critical findings and corrections

| Original issue | Correction |
|---|---|
| Single-note lookup used only the supplied ID, exposing another user's diary. | All note reads, updates, deletes and pin operations are scoped to the authenticated owner. |
| Missing notes caused null-owner dereferences and 500 errors. | Scoped queries return controlled 404 responses, invalid IDs return 400. |
| `refreshToken` was not in the schema, `jwt` was not imported in the controller, and refresh result was destructured with the wrong property. | Refresh hashes are persisted; signing and verification are centralized; rotation is atomic and returns the new token. |
| Logout used `.cookie()` instead of `.clearCookie()` and attempted to unset an undefined value. | Cookies clear correctly; sessions are revoked atomically, including access-expired logout with a valid refresh token. |
| Password change skipped validation and did not revoke sessions. | Password input is validated, bcrypt hash is stored, token version increments, and cookies clear. |
| Registration retry referenced an undefined avatar, used `.select()` on a document, and could rewrite an unrelated pending account. | Matching pending credentials can safely resend; verified or mismatched accounts cannot be overwritten. |
| Verification tokens had no expiry, could leak via user responses, and verification was not atomic. | SHA-256 hashes, a 24-hour expiry, atomic single-use verification and private-field exclusions. |
| Login validation allowed missing fields or object input, and logs contained credentials. | Strict string validation, exact identifier matching, generic credential errors and no credential logs. |
| Avatar upload used an unrestricted public disk directory and old avatar deletion referenced properties on a string. | Size/MIME/signature limits, in-memory upload, stored Cloudinary public ID and best-effort replacement cleanup. |
| Avatar route did not check the supplied user ID. | Only the authenticated user's ID is accepted. |
| Pagination accepted invalid/unbounded values, search accepted regex patterns, and sort fields were arbitrary. | Strict bounded integers, escaped search terms, sort allowlist and stable sort. |
| Partial note updates were not handled consistently and pin type was not enforced. | Validated partial updates and strict JSON booleans. |
| Empty lists incorrectly returned 404, and owner data could include private fields. | Empty lists return 200 and selected owner data is public only. |
| Unknown API routes returned frontend HTML or failed if frontend was absent. | JSON API 404s, standalone backend and optional frontend fallback. |
| Error handler leaked error messages and did not normalize common validation/upload errors. | Safe error envelopes, 400/409/413 mappings and generic internal errors. |
| Unnecessary packages, install-time frontend build and production use of nodemon. | Removed unused npm packages; regenerated lockfile; standard start/dev scripts. |
| Credentials and leftover local uploads were bundled. | Removed `.env` and old public images; added `.env.example` and `.gitignore`. |

Additional hardening: explicit JWT algorithms/type/unique IDs, separate secrets, session version checks, origin restrictions and basic security headers, account route rate limits, database indexes, startup configuration checks, and graceful shutdown.

## Verification status

- Static syntax: passed for every JavaScript file.
- Automated regression tests: see `TEST_RESULTS.txt` for the exact executed results. Controller tests mock database/provider calls; they are not full integration tests.
- npm registry DNS unavailable (`EAI_AGAIN`); `npm ci --offline` also could not install missing packages (`ENOTCACHED`). Real-runtime tests therefore skip here, and `npm audit` has not been run. Dependency versions are retained from the original lockfile where possible, not claimed to be latest or vulnerability-free.
- No live credentials were used, no production services were accessed, and the existing frontend was not supplied.

## Manual smoke / integration checklist (after npm ci and configuration)

1. Run `npm run check`, `npm test`, and `npm audit`; verify runtime tests no longer skip.
2. Start the server. Check `/api/v1/health` and ensure an unknown API path returns JSON 404.
3. Register a test account with an allowed avatar; confirm the email arrives and user JSON contains no password, verification or refresh hash. Before verification, login should fail; after clicking/calling verification, login should succeed. Reusing a link should fail.
4. Register a second test account. Create a note with user A, then use user B's token for read/update/delete/pin of A's note; each should return 404. Confirm A can still read and update it.
5. Check empty lists, literal search `.*`, page/limit validation, partial updates, and unpinning with `false`.
6. Login, refresh once, then reuse the original refresh token (expect 401). Use returned tokens for profile. Logout and confirm old access/refresh tokens fail. Test password change and re-login. Check local HTTP and production HTTPS cookie behavior.
7. Replace your avatar; confirm the new URL and old asset cleanup in Cloudinary. Invalid file types, oversize files, and attempts to update another user must fail.
8. Connect the existing frontend and check register, verify, login, notes, avatar and session flows. Back up the database before enabling new unique username indexes.
