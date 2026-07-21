# MR-SRS — EkoFrame Platform

## MOD_003 — User Management (Admin)

Admin-only back office for the global user directory: list/search, create + invite, inspect a user's project memberships, activate/deactivate, and administer skill tags / global admin flag.

**Related WBS IDs:** FEAT-EKO-003, FEAT-EKO-004

### FEAT_USR_001 — User Directory (List, Create, Detail)

Browse and search all users system-wide, create a new user (invited via email, no Admin-set password), and view a single user's identity plus their project memberships.

- **Priority:** must_have
- **Actors:** Admin
- **Related WBS IDs:** FEAT-EKO-003

**User Stories**

- `US_FEAT_USR_001_01` — As an **Admin**, I want to search and browse every user in the system, so that I can find and manage accounts.
- `US_FEAT_USR_001_02` — As an **Admin**, I want to create a new user account that self-activates via an emailed invite, so that I never need to know or set anyone's password.
- `US_FEAT_USR_001_03` — As an **Admin**, I want to open a user's detail view and see every project they belong to, so that I understand their footprint before acting on the account.

**Acceptance Criteria**

- `AC_FEAT_USR_001_01` — Given the user list, When filtered by `keyword`/`status`, Then only matching users are returned with pagination metadata, and a no-match search returns `items: []`/`total: 0` (not a 404)
- `AC_FEAT_USR_001_02` — Given a unique, valid email and a full name, When a user is created, Then the account is `Active` with no password, an invite email is sent, and the response reports whether the invite send succeeded
- `AC_FEAT_USR_001_03` — Given an email that already exists (including an `Inactive` account), When creation is attempted, Then it is rejected as a conflict
- `AC_FEAT_USR_001_04` — Given a valid `user_id`, When the detail view is requested, Then identity plus an array of `{project_id, name, role, joined_at}` is returned, empty array if the user has no memberships
- `AC_FEAT_USR_001_05` — Given an unknown `user_id`, When the detail view is requested, Then a not-found error is returned

**Business Rules**

- `BR_FEAT_USR_001_01` — Only Admin (`is_admin == true`) may call any endpoint in this feature; any other caller receives `FORBIDDEN`
- `BR_FEAT_USR_001_02` — `password_hash` and refresh tokens are never present in any response from this feature
- `BR_FEAT_USR_001_03` — Email is the unique identifier system-wide; duplicates are rejected even against `Inactive` accounts
- `BR_FEAT_USR_001_04` — Admin never sets a password directly — a new user activates via the same reset-token/email mechanism as Auth's forgot-password flow (`MOD_001`)
- `BR_FEAT_USR_001_05` — Only an Admin caller may set `is_admin: true` on the created user
- `BR_FEAT_USR_001_06` — If the invite email fails to send, the user record is still created; the Admin is offered a "resend invite" action

**API Contracts**

| Name             | Method | Endpoint               | Request                | Success → data                             | Error code → message                    |
| ---------------- | ------ | ---------------------- | ---------------------- | ------------------------------------------ | --------------------------------------- |
| List users       | GET    | `/api/users`           | query UserFilter       | `OPERATION_SUCCESS` → `UserListResponse`   | `FORBIDDEN` → `PERMISSION_DENIED`       |
| Create user      | POST   | `/api/users`           | body CreateUserRequest | `USER_CREATED` → `CreateUserResponse`      | `EMAIL_EXISTS` → `VALIDATION_ERROR_MSG` |
| View user detail | GET    | `/api/users/{user_id}` | —                      | `OPERATION_SUCCESS` → `UserDetailResponse` | `USER_NOT_FOUND` → `NOT_FOUND`          |

**UI Spec**

- **Screen `SCR_USR_001` — User Management** (web): Searchable/filterable user list (reuse DataTable), create-user form, user detail panel
  - Components: data_table/`users_table`, form/`create_user_form`, info_card/`user_detail`
  - User flow:
    1. Admin opens User Management → Load paginated, filterable user list
    2. Admin creates a user → Validate email uniqueness, create `Active` record, send invite email
    3. Admin opens a user row → Load detail with project memberships
  - Field validations: `email`→`EMAIL_REQUIRED`, `full_name`→`FULL_NAME_REQUIRED`, `skill_tags`→`SKILL_TAGS_ARRAY`

**Notifications**

- trigger `user_invited` → `USER_INVITE_EMAIL`

**Edge Cases**

- Search yields no results → `items: []`, `total: 0`, not an error
- Duplicate email on create → `EMAIL_EXISTS`
- Unknown `user_id` on detail → `USER_NOT_FOUND`
- Invite email send fails → user still created; `invite_sent: false` signals FE to show a resend action

### FEAT_USR_002 — User Status & Role Administration

Activate/deactivate a user without deleting their data, and replace a user's `skill_tags` and/or global `is_admin` flag.

- **Priority:** must_have
- **Actors:** Admin
- **Related WBS IDs:** FEAT-EKO-004

**User Stories**

- `US_FEAT_USR_002_01` — As an **Admin**, I want to deactivate or reactivate a user without deleting their history, so that I can suspend access while preserving audit/attribution.
- `US_FEAT_USR_002_02` — As an **Admin**, I want to edit a user's skill tags and global admin flag, so that their platform-level classification and authority stay accurate.

**Acceptance Criteria**

- `AC_FEAT_USR_002_01` — Given a target user and a new `status`, When submitted by an Admin, Then the user's status updates, and switching to `Inactive` revokes all of that user's refresh tokens
- `AC_FEAT_USR_002_02` — Given an Admin attempts to change their own `status`, When submitted, Then the request is rejected
- `AC_FEAT_USR_002_03` — Given `skill_tags` and/or `is_admin` in the request body, When submitted, Then those fields are fully replaced (not merged) on the target user
- `AC_FEAT_USR_002_04` — Given the request would set `is_admin: false` on the last remaining active Admin, When submitted, Then it is rejected as a conflict
- `AC_FEAT_USR_002_05` — Given two Admins submit a role-update PUT for the same `user_id` at the same time, When processed, Then a cache lock serializes them — the first acquires the lock and completes, the second waits and then applies against the state left by the first (no interleaved/lost write); no `409` is returned to the second caller for this reason alone

**Business Rules**

- `BR_FEAT_USR_002_01` — Only Admin may call either endpoint in this feature
- `BR_FEAT_USR_002_02` — An Admin cannot change their own `status` (prevents accidental self-lockout); they may still change their own `skill_tags`/`is_admin` via the role-update endpoint if another active Admin remains
- `BR_FEAT_USR_002_03` — Deactivating a user (`Inactive`) revokes all of their refresh tokens immediately, signing them out of every device; a deactivated user cannot log in but their prior audit/attribution data is preserved unchanged
- `BR_FEAT_USR_002_04` — `full_name`, `email`, `status`, and password are not editable via the role-update endpoint — use `FEAT_PROF_001` (`full_name`, self only), this feature's status endpoint (`status`), or `MOD_001` (password); unrecognized fields in the body are ignored
- `BR_FEAT_USR_002_05` — The role-update endpoint uses PUT (replace) semantics for `skill_tags`: submitting `skill_tags: []` clears all existing tags
- `BR_FEAT_USR_002_06` — The system must always retain at least one active Admin; an Admin may still demote themselves if another active Admin exists
- `BR_FEAT_USR_002_07` — Concurrency on the role-update endpoint is handled with a short-lived **cache lock** (Redis, key `lock:user:{user_id}`), not an optimistic-lock/version field: the request acquires the lock before reading+writing the user, holds it for the duration of the update, and releases it after. A second concurrent request for the same `user_id` blocks until the lock is released, then proceeds against the now-current state — this is last-write-wins **serialized through the lock**, not a rejected conflict; if the lock cannot be acquired within a short timeout, the request fails with `LOCK_TIMEOUT` rather than corrupting state

**API Contracts**

| Name                          | Method | Endpoint                      | Request                      | Success → data                            | Error code → message                                                                                                |
| ----------------------------- | ------ | ----------------------------- | ---------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Update user status            | PATCH  | `/api/users/{user_id}/status` | body UpdateUserStatusRequest | `USER_STATUS_UPDATED` → `UserListItemDTO` | `SELF_STATUS_CHANGE_DENIED` → `VALIDATION_ERROR_MSG`; `USER_NOT_FOUND` → `NOT_FOUND`                                |
| Update user skill tags / role | PUT    | `/api/users/{user_id}`        | body UpdateUserRoleRequest   | `USER_UPDATED` → `UserDetailResponse`     | `USER_NOT_FOUND` → `NOT_FOUND`; `LAST_ADMIN_REQUIRED` → `VALIDATION_ERROR_MSG`; `LOCK_TIMEOUT` → `LOCK_TIMEOUT_MSG` |

**UI Spec**

- **Screen `SCR_USR_002` — User Detail Actions** (web): Activate/Deactivate toggle, skill-tag editor, admin-flag toggle, embedded in the User Detail panel from `FEAT_USR_001`
  - Components: toggle/`status_toggle`, tag_input/`skill_tags_input`, toggle/`is_admin_toggle`
  - User flow:
    1. Admin toggles status on a user detail row → Confirm, update status, revoke sessions if deactivating
    2. Admin edits skill tags and/or the admin flag and saves → Validate last-admin invariant, replace fields, show updated user
  - Field validations: `status`→`USER_STATUS_ENUM`, `skill_tags`→`SKILL_TAGS_ARRAY`

**Edge Cases**

- Admin attempts to deactivate themselves → `SELF_STATUS_CHANGE_DENIED`
- Target `user_id` does not exist → `USER_NOT_FOUND`
- Last active Admin attempts to self-demote `is_admin` to false → `LAST_ADMIN_REQUIRED`
- `Inactive` user with a live session on another device → next request from that device returns `UNAUTHORIZED` immediately after deactivation
- Two Admins PUT the same `user_id` simultaneously → the second request blocks on `lock:user:{user_id}` and applies after the first completes; if the lock is held past the timeout (e.g. a stuck request), the second request fails with `LOCK_TIMEOUT` instead of waiting indefinitely or corrupting state

**Dependencies**

- `MOD_001` — Deactivation and role updates revoke sessions using Authentication's refresh-token model
- `MOD_004` — Adding a user to a project ("Add user to project" from the User screen) reuses Project Management's add-member endpoint (`PR3`); there is no separate API for it in this module
- `MOD_006` — A user's per-project role (shown alongside project membership) is sourced from the Permission module, not duplicated here
