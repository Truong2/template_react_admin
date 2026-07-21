# MR-SRS — EkoFrame Platform

## MOD_002 — Profile (Self-Service)

Lets the currently logged-in user view and maintain their own identity and password — deliberately separated from Admin-only User Management (`MOD_003`) and from project/role permission lookups.

**Related WBS IDs:** FEAT-EKO-002

### FEAT_PROF_001 — View & Edit Own Profile

Fetch identity for the logged-in user (bootstrap/refetch), change own password while authenticated, and update the one editable display field (`full_name`).

- **Priority:** must_have
- **Actors:** Admin, PM, Member
- **Related WBS IDs:** FEAT-EKO-002

**User Stories**

- `US_FEAT_PROF_001_01` — As a logged-in user, I want to fetch my own profile without re-running the login flow, so that the app can refetch my identity from a stored token (e.g. on app boot).
- `US_FEAT_PROF_001_02` — As a logged-in user, I want to change my password knowing my current one, so that I can rotate credentials without going through the forgot-password email flow.
- `US_FEAT_PROF_001_03` — As a logged-in user, I want to edit my display name, so that my identity stays accurate.

**Acceptance Criteria**

- `AC_FEAT_PROF_001_01` — Given a valid access token, When the profile is fetched, Then basic identity fields are returned and never include `password_hash` or `refresh_token`
- `AC_FEAT_PROF_001_02` — Given a correct `current_password` and a `new_password` meeting the strength policy that matches `confirm_password`, When submitted, Then the password updates and every refresh token except the current session's is revoked
- `AC_FEAT_PROF_001_03` — Given an incorrect `current_password`, When submitted, Then the request is rejected with `400` and this attempt is **not** counted against the Auth module's login-lockout counter
- `AC_FEAT_PROF_001_04` — Given a non-empty `full_name`, When submitted, Then the profile updates and the response mirrors the `ProfileDTO` shape
- `AC_FEAT_PROF_001_05` — Given `email`, `status`, `is_admin`, or `skill_tags` are sent in the update-profile body, When processed, Then those fields are silently ignored (not an error)

**Business Rules**

- `BR_FEAT_PROF_001_01` — This endpoint only ever returns/mutates the caller's own record, derived from the access token — it never accepts a `user_id` parameter (contrast with Admin's `US3` in `MOD_003`, which can view any user)
- `BR_FEAT_PROF_001_02` — Project/role/permission information is intentionally excluded from the profile payload; FE composes identity + permissions from separate calls
- `BR_FEAT_PROF_001_03` — Change-password uses the same password-strength policy as Auth's reset flow (≥ 8 chars, upper+lower+digit, must differ from current password) but is a distinct flow that requires knowing the current password
- `BR_FEAT_PROF_001_04` — Change-password revokes all refresh tokens **except** the session making the request, so other devices are signed out but the current one is not
- `BR_FEAT_PROF_001_05` — `email`, `status`, `is_admin`, and `skill_tags` cannot be changed via this module — email has no change flow in MVP, status/is_admin are Admin-only (`MOD_003`), and skill tags are Admin-managed with no self-service edit in MVP
- `BR_FEAT_PROF_001_06` — A token that is structurally valid but belongs to a user who has since become `Inactive` or been deleted is rejected with `UNAUTHORIZED`, consistent with the Auth module's session-expiry behavior

**API Contracts**

| Name                    | Method | Endpoint                       | Request                    | Success → data                        | Error code → message                                                                   |
| ----------------------- | ------ | ------------------------------ | -------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------- |
| Get current profile     | GET    | `/api/profile`                 | —                          | `OPERATION_SUCCESS` → `ProfileDTO`    | `UNAUTHORIZED` → `SESSION_EXPIRED`                                                     |
| Change own password     | PATCH  | `/api/profile/change-password` | body ChangePasswordRequest | `PASSWORD_CHANGED` → `SuccessMessage` | `INVALID_CURRENT_PASSWORD` → `VALIDATION_ERROR_MSG`; `WEAK_PASSWORD` → `WEAK_PASSWORD` |
| Update own profile info | PATCH  | `/api/profile`                 | body UpdateProfileRequest  | `PROFILE_UPDATED` → `ProfileDTO`      | `VALIDATION_ERROR` → `VALIDATION_ERROR_MSG`                                            |

**UI Spec**

- **Screen `SCR_PROF_001` — My Profile** (web): Identity display, "Change password" panel, editable display name
  - Components: info_card/`profile_card`, form/`change_password_form`, form/`edit_name_form`
  - User flow:
    1. User opens Profile → Load current identity via `GET /api/profile`
    2. User submits current + new + confirm password → Validate, update, revoke other sessions, show success
    3. User edits display name and saves → Validate, update, show refreshed profile
  - Field validations: `current_password`→`required`, `new_password`→`PASSWORD_STRENGTH`, `confirm_password`→`PASSWORD_CONFIRM_MATCH`, `full_name`→`FULL_NAME_REQUIRED`

**Edge Cases**

- `full_name` empty or missing on update → `VALIDATION_ERROR`
- Password changed successfully while another browser tab is open → that tab receives `UNAUTHORIZED` on its next request and must re-authenticate (by design)
- Access token valid but the user was deactivated after issuance → `UNAUTHORIZED`, forcing re-login

**Dependencies**

- `MOD_001` — Change-password and update-profile both operate on the session/token model defined by Authentication
