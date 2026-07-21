# MR-SRS — EkoFrame Platform

## MOD_001 — Authentication

Email/password login with rotating refresh tokens, brute-force lockout, and a non-enumerating forgot/reset password flow.

**Related WBS IDs:** FEAT-EKO-001

### FEAT_AUTH_001 — Login, Session Refresh & Password Recovery

Authenticate with email/password, silently refresh an expiring session, and recover access via a single-use, time-limited emailed reset token.

- **Priority:** must_have
- **Actors:** Guest
- **Related WBS IDs:** FEAT-EKO-001

**User Stories**

- `US_FEAT_AUTH_001_01` — As a **Guest**, I want to log in with my email and password, so that I can access the projects I'm a member of.
- `US_FEAT_AUTH_001_02` — As a **Guest** (logged-in session), I want my session to refresh silently when the access token expires, so that I'm not forced to re-authenticate constantly.
- `US_FEAT_AUTH_001_03` — As a **Guest**, I want to request a password-reset link by email and set a new password, so that I can regain access if I forget my password.

**Acceptance Criteria**

- `AC_FEAT_AUTH_001_01` — Given valid email + password for an `Active` user, When logging in, Then an access token, refresh token, and user identity are returned; the response does **not** include a project/role list
- `AC_FEAT_AUTH_001_02` — Given 5 consecutive failed login attempts for the same email, When a 6th attempt is made within 15 minutes, Then the account is rejected as locked
- `AC_FEAT_AUTH_001_03` — Given a valid, unrevoked refresh token, When exchanged, Then a new access/refresh token pair is issued and the old refresh token is revoked (rotation)
- `AC_FEAT_AUTH_001_04` — Given a refresh token that was already revoked (rotated) is submitted again, When detected, Then all refresh tokens for that user are revoked and re-login is required
- `AC_FEAT_AUTH_001_05` — Given any email submitted to forgot-password, When processed, Then the response is identical whether or not the email exists in the system
- `AC_FEAT_AUTH_001_06` — Given a valid, unused, unexpired reset token and a password meeting the strength policy, When reset is submitted, Then the password is updated and every existing refresh token for that user is revoked
- `AC_FEAT_AUTH_001_07` — Given login succeeds, When the session is issued, Then the Permission module's cache (`perm:{user_id}`, see `MOD_006` `FEAT_PERM_001`) is warmed server-side with **all** of the user's project memberships, regardless of status — this is a side effect, not part of the login response payload

**Business Rules**

- `BR_FEAT_AUTH_001_01` — 5 consecutive wrong-password attempts locks the account for 15 minutes; the counter is keyed by email in Redis
- `BR_FEAT_AUTH_001_02` — `Inactive` users cannot log in; the error message is the same generic "email or password incorrect" (no status leak)
- `BR_FEAT_AUTH_001_03` — Login never reveals whether an email exists; the error is identical for wrong-email and wrong-password
- `BR_FEAT_AUTH_001_04` — Access token TTL is 15 minutes (JWT); refresh token TTL is 7 days and is persisted server-side
- `BR_FEAT_AUTH_001_05` — Refresh-token rotation is mandatory: each refresh token is single-use; reuse of an already-rotated token revokes the entire user's token set (theft-detection)
- `BR_FEAT_AUTH_001_06` — Forgot-password always returns HTTP 200 with the same message, regardless of whether the email exists (anti-enumeration)
- `BR_FEAT_AUTH_001_07` — Forgot-password is rate-limited to 3 requests/email/hour; issuing a new reset token invalidates any prior unused token for that user
- `BR_FEAT_AUTH_001_08` — Reset tokens are random (32 bytes), stored hashed, single-use, and expire after 30 minutes
- `BR_FEAT_AUTH_001_09` — New password must be ≥ 8 characters with at least one uppercase, one lowercase and one digit, must match `confirm_password`, and must not equal the current password
- `BR_FEAT_AUTH_001_10` — A successful password reset revokes all of the user's existing refresh tokens, signing out every device
- `BR_FEAT_AUTH_001_11` — Login does **not** return project/role data — the client fetches it separately via `MOD_006`'s `GET /api/permissions/my-projects`. As a performance optimization only, a successful login eagerly warms that endpoint's cache (`perm:{user_id}`) with **all** of the user's project memberships, `Active` and `Archived` alike (see `BR_FEAT_PERM_001_03` in `MOD_006`), so the client's first my-projects call after login is a cache hit instead of a cold-cache DB query

**API Contracts**

| Name            | Method | Endpoint                    | Request                    | Success → data                              | Error code → message                                                            |
| --------------- | ------ | --------------------------- | -------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------- |
| Login           | POST   | `/api/auth/login`           | body LoginRequest          | `LOGIN_SUCCESS` → `LoginResponse`           | `INVALID_CREDENTIALS` → `LOGIN_FAILED`; `ACCOUNT_LOCKED` → `ACCOUNT_LOCKED_MSG` |
| Refresh session | POST   | `/api/auth/refresh`         | body RefreshTokenRequest   | `TOKEN_REFRESHED` → `RefreshTokenResponse`  | `INVALID_REFRESH_TOKEN` → `SESSION_EXPIRED`                                     |
| Forgot password | POST   | `/api/auth/forgot-password` | body ForgotPasswordRequest | `PASSWORD_RESET_SENT` → `SuccessMessage`    | `RATE_LIMITED` → `RATE_LIMITED_MSG`                                             |
| Reset password  | POST   | `/api/auth/reset-password`  | body ResetPasswordRequest  | `PASSWORD_RESET_SUCCESS` → `SuccessMessage` | `INVALID_TOKEN` → `INVALID_TOKEN`; `WEAK_PASSWORD` → `WEAK_PASSWORD`            |

**UI Spec**

- **Screen `SCR_AUTH_001` — Login** (web): Email/password form with a "Forgot password?" link
  - Components: login_form/`login_form`, link/`forgot_password_link`
  - User flow:
    1. Guest submits email + password → Validate, issue session, redirect to project list
    2. Guest clicks "Forgot password?" → Navigate to Forgot Password screen
  - Field validations: `email`→`EMAIL_REQUIRED`, `password`→`required`
- **Screen `SCR_AUTH_002` — Forgot / Reset Password** (web): Two-step flow — request email, then set new password from the emailed link
  - Components: form/`forgot_password_form`, form/`reset_password_form`
  - User flow:
    1. Guest submits email → Show the identical "if this email exists" confirmation regardless of outcome
    2. Guest opens the emailed link and submits new + confirm password → Validate strength/match, update password, revoke all sessions, redirect to Login
  - Field validations: `email`→`EMAIL_REQUIRED`, `new_password`→`PASSWORD_STRENGTH`, `confirm_password`→`PASSWORD_CONFIRM_MATCH`

**Notifications**

- trigger `forgot_password_requested` → `PASSWORD_RESET_EMAIL`

**Edge Cases**

- User has never been assigned to any project → login still succeeds; the warmed cache is empty, and the client's subsequent `GET /api/permissions/my-projects` call returns `projects: []`, `total: 0`; FE shows an empty state directing the user to contact an Admin
- Refresh race from multiple browser tabs → only the first refresh call succeeds; the others receive `INVALID_REFRESH_TOKEN` and must retry with the new token (FE must queue in-flight requests during a refresh)
- Reset/forgot email delivery fails → the request still returns 200 to the caller; the failure is logged and alerted internally so no information is leaked via the API response
- Password reset completed while another device holds an active session → that device is signed out on its next request (refresh tokens revoked); this is intended security behavior

**Dependencies**

- `MOD_002` — Profile's change-password flow (PF2) revokes sessions using the same token model but does not share this module's brute-force lockout counter
- `MOD_003` — User Management's create-user flow (US2) issues its invite via this module's reset-token mechanism (no separate invite token type)
- `MOD_006` — Login warms the Permission module's `perm:{user_id}` cache as a performance optimization; the actual project/role list is owned and served by `FEAT_PERM_001`, not by this module
