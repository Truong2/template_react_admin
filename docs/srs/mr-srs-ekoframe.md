# MR-SRS — EkoFrame Platform

- **Version:** v1
- **Source:** `SRS_EkoFrame_v1.0.md` (authoritative BE spec per `EkoFrame-FE-BE-Integration-Matrix.md`)
- **Domain:** ai-requirement-analysis-platform

EkoFrame is an AI-assisted requirement analysis platform. Users authenticate, are organized into projects with a per-project role (PM or Member), upload requirement-document artifacts into a project, and run an AI pipeline (out of scope for this document set) against those artifacts. This document set covers the **Auth, Profile, User Management, Project Management, Permission and Artifact (requirement-document input)** modules only.

**Scope:** 6 modules · 10 features

## Table of Contents

- 1. Components
- 2. Actors
- 3. MOD_001 — Authentication
- 4. MOD_002 — Profile (Self-Service)
- 5. MOD_003 — User Management (Admin)
- 6. MOD_004 — Project Management
- 7. MOD_005 — Artifact (Requirement Document Input)
- 8. MOD_006 — Permission
- 9. Non-Functional Requirements, Assumptions & Open Questions

## Components

### Error Codes

| Code                        | Message                                                                       | Description                                                                                 |
| --------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`          | Please check your input and try again                                         | Generic field validation error                                                              |
| `UNAUTHORIZED`              | Your session is invalid or has expired                                        | Missing, invalid or expired access token                                                    |
| `FORBIDDEN`                 | You do not have permission to perform this action                             | Authenticated but not allowed (RBAC / project role)                                         |
| `INVALID_CREDENTIALS`       | Email or password is incorrect                                                | Login email/password do not match                                                           |
| `ACCOUNT_LOCKED`            | Account temporarily locked, try again in 15 minutes                           | 5 consecutive failed login attempts                                                         |
| `INVALID_REFRESH_TOKEN`     | Session expired, please log in again                                          | Refresh token missing, expired, revoked, or reused after rotation                           |
| `INVALID_TOKEN`             | Link is invalid or has expired                                                | Password-reset token invalid, used, or expired                                              |
| `WEAK_PASSWORD`             | Password must be at least 8 characters with uppercase, lowercase and a number | Password does not meet strength policy                                                      |
| `RATE_LIMITED`              | You have made too many requests, please try again later                       | Forgot-password rate limit exceeded (3/email/hour)                                          |
| `INVALID_CURRENT_PASSWORD`  | Current password is incorrect                                                 | Change-password: `current_password` does not match                                          |
| `EMAIL_EXISTS`              | This email already exists in the system                                       | Email is not unique (including Inactive users)                                              |
| `USER_NOT_FOUND`            | User not found                                                                | No user matches the given `user_id`                                                         |
| `SELF_STATUS_CHANGE_DENIED` | You cannot change your own status                                             | Admin attempted to change their own `status`                                                |
| `LAST_ADMIN_REQUIRED`       | The system must have at least one active Admin                                | Attempt to demote the last active Admin's `is_admin` to false                               |
| `LOCK_TIMEOUT`              | Another update to this record is in progress, please try again                | Could not acquire the per-record cache lock (e.g. `lock:user:{user_id}`) within the timeout |
| `PROJECT_NAME_EXISTS`       | Project name already exists                                                   | `name` is not unique system-wide                                                            |
| `PROJECT_NOT_FOUND`         | Project not found                                                             | No project matches the given `project_id`                                                   |
| `PROJECT_ARCHIVED`          | Project is Archived and cannot be modified                                    | Write attempted on a project with `status = Archived`                                       |
| `ROLE_ASSIGN_DENIED`        | Only Admin can assign the PM role                                             | PM tried to add a member with `role = PM`                                                   |
| `ALREADY_MEMBER`            | User is already a member of this project                                      | Add-member on an existing active membership                                                 |
| `SELF_REMOVE_DENIED`        | You cannot remove yourself from the project                                   | PM tried to remove their own membership                                                     |
| `LAST_PM_REQUIRED`          | Project must have at least one active PM                                      | Remove-member would leave the project with zero active PMs                                  |
| `UNSUPPORTED_FILE_TYPE`     | Only .docx, .pdf, .xlsx, .txt, .md are supported                              | Uploaded file extension/mime type not allowed (per-file)                                    |
| `FILE_TOO_LARGE`            | File exceeds the 50MB limit                                                   | Uploaded file exceeds the per-file size limit (per-file)                                    |
| `TOO_MANY_FILES`            | A maximum of 10 files per request is allowed                                  | Upload batch exceeds 10 files                                                               |
| `NO_VALID_FILE`             | No valid file was found in the request                                        | Every file in the upload batch was rejected                                                 |

### Messages

| Key                        | Type    | Content                                                              |
| -------------------------- | ------- | -------------------------------------------------------------------- |
| `VALIDATION_ERROR_MSG`     | error   | Please check your input and try again                                |
| `OPERATION_SUCCESS`        | success | Operation completed successfully                                     |
| `PERMISSION_DENIED`        | error   | You do not have permission to perform this action                    |
| `NOT_FOUND`                | error   | The requested resource was not found                                 |
| `SESSION_EXPIRED`          | info    | Your session has expired. Please log in again.                       |
| `LOGIN_SUCCESS`            | success | Welcome back                                                         |
| `LOGIN_FAILED`             | error   | Email or password is incorrect                                       |
| `ACCOUNT_LOCKED_MSG`       | error   | Account temporarily locked, try again in 15 minutes                  |
| `TOKEN_REFRESHED`          | success | Session refreshed                                                    |
| `PASSWORD_RESET_SENT`      | info    | If the email exists in the system, reset instructions have been sent |
| `PASSWORD_RESET_SUCCESS`   | success | Password reset successfully, please log in                           |
| `PASSWORD_CHANGED`         | success | Password changed successfully                                        |
| `PROFILE_UPDATED`          | success | Profile updated successfully                                         |
| `USER_CREATED`             | success | User created and invited successfully                                |
| `USER_STATUS_UPDATED`      | success | User status updated successfully                                     |
| `USER_UPDATED`             | success | User updated successfully                                            |
| `PROJECT_CREATED`          | success | Project created successfully                                         |
| `PROJECT_STATUS_UPDATED`   | success | Project status updated successfully                                  |
| `PROJECT_UPDATED`          | success | Project updated successfully                                         |
| `MEMBER_ADDED`             | success | Member added to project                                              |
| `MEMBER_REMOVED`           | success | Member removed from project                                          |
| `ARTIFACT_UPLOAD_ACCEPTED` | success | Files accepted and are being processed                               |
| `RATE_LIMITED_MSG`         | error   | You have made too many requests, please try again later              |
| `LOCK_TIMEOUT_MSG`         | error   | Another update to this record is in progress, please try again       |

### Validations

| Key                      | Rule                                                          | Error Code              |
| ------------------------ | ------------------------------------------------------------- | ----------------------- |
| `EMAIL_REQUIRED`         | `required+email+max_length:255`                               | `VALIDATION_ERROR`      |
| `PASSWORD_STRENGTH`      | `required+min_length:8+pattern:has_upper+has_lower+has_digit` | `WEAK_PASSWORD`         |
| `PASSWORD_CONFIRM_MATCH` | `required+equals_field:new_password`                          | `VALIDATION_ERROR`      |
| `FULL_NAME_REQUIRED`     | `required+min_length:1+max_length:255`                        | `VALIDATION_ERROR`      |
| `PROJECT_NAME_REQUIRED`  | `required+min_length:1+max_length:255`                        | `VALIDATION_ERROR`      |
| `TEXT_SHORT`             | `max_length:255`                                              | `VALIDATION_ERROR`      |
| `TEXT_LONG`              | `max_length:5000`                                             | `VALIDATION_ERROR`      |
| `RESET_TOKEN`            | `required+min_length:1`                                       | `INVALID_TOKEN`         |
| `USER_STATUS_ENUM`       | `required+enum:Active,Inactive`                               | `VALIDATION_ERROR`      |
| `PROJECT_STATUS_ENUM`    | `required+enum:Active,Archived`                               | `VALIDATION_ERROR`      |
| `PROJECT_ROLE_ENUM`      | `required+enum:PM,Member`                                     | `VALIDATION_ERROR`      |
| `SORT_TYPE_ENUM`         | `enum:ASC,DESC`                                               | `VALIDATION_ERROR`      |
| `SKILL_TAGS_ARRAY`       | `array+item_max_length:50`                                    | `VALIDATION_ERROR`      |
| `ARTIFACT_FILE`          | `required+file_type:docx,pdf,xlsx,txt,md+file_size_max:50`    | `UNSUPPORTED_FILE_TYPE` |
| `ARTIFACT_BATCH_SIZE`    | `max_items:10`                                                | `TOO_MANY_FILES`        |

### Workflow Lanes & Steps (Master Data)

Fixed seed data returned by the Permission module (`MOD_006`, `FEAT_PERM_002`) to describe the pipeline shape. This structure — lane names, step codes, order, and which steps are optional/skippable — never varies by user or project; only the per-role `can_run`/`can_save`/`can_skip` flags derived from it vary. Actually _running_ a step, its generated output, and its runtime status (`Locked`/`Draft`/`Saved`/`Skipped`) belong to the out-of-scope Agent/Workflow module — this table is the static shape only.

| Lane          | Order | Step               | UI Code | Optional (skippable) |
| ------------- | ----- | ------------------ | ------- | -------------------- |
| `requirement` | 1     | `ingest`           | R1      | No                   |
| `requirement` | 2     | `extract`          | R2      | No                   |
| `requirement` | 3     | `clarify`          | R3      | No                   |
| `requirement` | 4     | `function_list`    | R4      | No                   |
| `requirement` | 5     | `validation`       | R7      | No                   |
| `requirement` | 6     | `nfr`              | R5      | Yes                  |
| `requirement` | 7     | `risk`             | R6      | Yes                  |
| `requirement` | 8     | `estimation`       | R8      | No                   |
| `planning`    | 1     | `info`             | P1      | No                   |
| `planning`    | 2     | `wbs`              | P2      | No                   |
| `design`      | 1     | `hld`              | D1      | No                   |
| `design`      | 2     | `database`         | D2      | No                   |
| `design`      | 3     | `srs`              | D3      | No                   |
| `design`      | 4     | `wireframe_spec`   | D4      | No                   |
| `design`      | 5     | `wireframe_engine` | D5      | No                   |
| `report`      | 1     | `weekly_report`    | F1      | No                   |

> `jira` (Jira Backlog Push, would sit at `planning` order 3) is intentionally excluded — out of v1 scope; the `design` lane unlocks on `wbs` Saved, not on `jira`.

**Role → capability derivation** (applies uniformly to every step above; not stored per-step, computed at read time):

| Capability                        | Admin | PM   | Member |
| --------------------------------- | ----- | ---- | ------ |
| `can_run`                         | true  | true | true   |
| `can_save`                        | true  | true | false  |
| `can_skip` (only on `nfr`/`risk`) | true  | true | false  |

### DTOs

#### `PaginationMeta`

_Pagination metadata for list responses; mirrors the request's `offset`/`limit`_

| Field    | Type    | Required | Validation | Default | Description                                    |
| -------- | ------- | -------- | ---------- | ------- | ---------------------------------------------- |
| `total`  | integer | yes      |            |         | Total matching rows, ignoring `limit`/`offset` |
| `offset` | integer | yes      |            |         | Echoes the request `offset`                    |
| `limit`  | integer | yes      |            |         | Echoes the request `limit`                     |

#### `PaginationFilterDto`

_Base pagination/sort/search query parameters — matches the backend's `PaginationFilterDto` field-for-field. Every list endpoint in this document set accepts these fields; module-specific filters extend it with additional fields._

| Field       | Type             | Required | Validation       | Default | Description                                            |
| ----------- | ---------------- | -------- | ---------------- | ------- | ------------------------------------------------------ |
| `limit`     | integer          | no       | `min:1`          | 10      | Page size                                              |
| `offset`    | integer          | no       | `min:0`          | 0       | Zero-based row offset                                  |
| `sortField` | string           | no       |                  |         | Field name to sort by; omitted = backend default order |
| `sortType`  | enum (ASC, DESC) | no       | `SORT_TYPE_ENUM` | DESC    |                                                        |
| `keyword`   | string           | no       |                  |         | Free-text search                                       |
| `createdAt` | date             | no       |                  |         | Filter by creation date                                |

#### `AuthUserDTO`

_Basic identity returned on login_

| Field       | Type    | Required | Validation | Default | Description   |
| ----------- | ------- | -------- | ---------- | ------- | ------------- |
| `id`        | string  | yes      |            |         | e.g. `usr_01` |
| `email`     | email   | yes      |            |         |               |
| `full_name` | string  | yes      |            |         |               |
| `is_admin`  | boolean | yes      |            |         |               |

#### `LoginRequest`

_Email/password login_

| Field      | Type     | Required | Validation       | Default | Description |
| ---------- | -------- | -------- | ---------------- | ------- | ----------- |
| `email`    | email    | yes      | `EMAIL_REQUIRED` |         |             |
| `password` | password | yes      | `required`       |         |             |

#### `LoginResponse`

_Authenticated session payload_

| Field           | Type                 | Required | Validation | Default | Description                       |
| --------------- | -------------------- | -------- | ---------- | ------- | --------------------------------- |
| `access_token`  | string               | yes      |            |         | JWT, TTL 15 minutes               |
| `refresh_token` | string               | yes      |            |         | TTL 7 days, persisted server-side |
| `expires_in`    | integer              | yes      |            | 900     | Access token TTL in seconds       |
| `user`          | object → AuthUserDTO | yes      |            |         |                                   |

Project/role data is intentionally not included in this response — the server warms the Permission module's cache (`perm:{user_id}`, all of the user's project memberships, any status) as a side effect of login, but the client fetches the actual list via `MOD_006`'s `GET /api/permissions/my-projects` (`FEAT_PERM_001`), which then hits that warm cache.

#### `RefreshTokenRequest`

_Exchange a refresh token for a new token pair_

| Field           | Type   | Required | Validation | Default | Description |
| --------------- | ------ | -------- | ---------- | ------- | ----------- |
| `refresh_token` | string | yes      | `required` |         |             |

#### `RefreshTokenResponse`

_New token pair (rotation)_

| Field           | Type    | Required | Validation | Default | Description                  |
| --------------- | ------- | -------- | ---------- | ------- | ---------------------------- |
| `access_token`  | string  | yes      |            |         |                              |
| `refresh_token` | string  | yes      |            |         | Old refresh token is revoked |
| `expires_in`    | integer | yes      |            | 900     |                              |

#### `ForgotPasswordRequest`

_Request a password reset email_

| Field   | Type  | Required | Validation       | Default | Description |
| ------- | ----- | -------- | ---------------- | ------- | ----------- |
| `email` | email | yes      | `EMAIL_REQUIRED` |         |             |

#### `ResetPasswordRequest`

_Set a new password using an emailed reset token_

| Field              | Type     | Required | Validation               | Default | Description |
| ------------------ | -------- | -------- | ------------------------ | ------- | ----------- |
| `token`            | string   | yes      | `RESET_TOKEN`            |         |             |
| `new_password`     | password | yes      | `PASSWORD_STRENGTH`      |         |             |
| `confirm_password` | password | yes      | `PASSWORD_CONFIRM_MATCH` |         |             |

#### `ProfileDTO`

_Own-profile payload (self-service)_

| Field        | Type                    | Required | Validation | Default | Description                   |
| ------------ | ----------------------- | -------- | ---------- | ------- | ----------------------------- |
| `id`         | string                  | yes      |            |         |                               |
| `email`      | email                   | yes      |            |         | Not editable via profile API  |
| `full_name`  | string                  | yes      |            |         |                               |
| `is_admin`   | boolean                 | yes      |            |         |                               |
| `status`     | enum (Active, Inactive) | yes      |            |         |                               |
| `skill_tags` | array → string          | yes      |            |         | Admin-managed; read-only here |
| `created_at` | datetime                | yes      |            |         |                               |

#### `ChangePasswordRequest`

_Change own password while logged in_

| Field              | Type     | Required | Validation               | Default | Description |
| ------------------ | -------- | -------- | ------------------------ | ------- | ----------- |
| `current_password` | password | yes      | `required`               |         |             |
| `new_password`     | password | yes      | `PASSWORD_STRENGTH`      |         |             |
| `confirm_password` | password | yes      | `PASSWORD_CONFIRM_MATCH` |         |             |

#### `UpdateProfileRequest`

_Editable own-profile fields_

| Field       | Type   | Required | Validation           | Default | Description                            |
| ----------- | ------ | -------- | -------------------- | ------- | -------------------------------------- |
| `full_name` | string | yes      | `FULL_NAME_REQUIRED` |         | Only editable own-profile field in MVP |

#### `SuccessMessage`

_Generic success acknowledgement_

| Field     | Type   | Required | Validation | Default | Description |
| --------- | ------ | -------- | ---------- | ------- | ----------- |
| `message` | string | yes      |            |         |             |

#### `UserListItemDTO`

_User row for the admin user directory_

| Field           | Type                    | Required | Validation | Default | Description                                |
| --------------- | ----------------------- | -------- | ---------- | ------- | ------------------------------------------ |
| `id`            | string                  | yes      |            |         |                                            |
| `email`         | email                   | yes      |            |         |                                            |
| `full_name`     | string                  | yes      |            |         |                                            |
| `is_admin`      | boolean                 | yes      |            |         |                                            |
| `status`        | enum (Active, Inactive) | yes      |            |         |                                            |
| `project_count` | integer                 | yes      |            |         | Number of projects the user is a member of |
| `created_at`    | datetime                | yes      |            |         |                                            |

#### `UserFilter`

_Admin user list filter — extends `PaginationFilterDto`_

| Field       | Type                    | Required | Validation       | Default | Description                           |
| ----------- | ----------------------- | -------- | ---------------- | ------- | ------------------------------------- |
| `limit`     | integer                 | no       | `min:1`          | 10      |                                       |
| `offset`    | integer                 | no       | `min:0`          | 0       |                                       |
| `sortField` | string                  | no       |                  |         | e.g. `createdAt`, `fullName`, `email` |
| `sortType`  | enum (ASC, DESC)        | no       | `SORT_TYPE_ENUM` | DESC    |                                       |
| `keyword`   | string                  | no       |                  |         | Matches name/email                    |
| `createdAt` | date                    | no       |                  |         |                                       |
| `status`    | enum (Active, Inactive) | no       |                  |         |                                       |

#### `UserListResponse`

_Paginated user directory_

| Field    | Type                    | Required | Validation | Default | Description                 |
| -------- | ----------------------- | -------- | ---------- | ------- | --------------------------- |
| `items`  | array → UserListItemDTO | yes      |            |         |                             |
| `total`  | integer                 | yes      |            |         |                             |
| `offset` | integer                 | yes      |            |         | Echoes the request `offset` |
| `limit`  | integer                 | yes      |            |         | Echoes the request `limit`  |

#### `CreateUserRequest`

_Admin creates a new user account_

| Field        | Type           | Required | Validation           | Default | Description                                  |
| ------------ | -------------- | -------- | -------------------- | ------- | -------------------------------------------- |
| `email`      | email          | yes      | `EMAIL_REQUIRED`     |         | Unique system-wide, including Inactive users |
| `full_name`  | string         | yes      | `FULL_NAME_REQUIRED` |         |                                              |
| `is_admin`   | boolean        | no       |                      | False   | Only Admin may set true                      |
| `skill_tags` | array → string | no       | `SKILL_TAGS_ARRAY`   |         |                                              |

#### `CreateUserResponse`

_Newly created user_

| Field         | Type                    | Required | Validation | Default | Description                                                |
| ------------- | ----------------------- | -------- | ---------- | ------- | ---------------------------------------------------------- |
| `id`          | string                  | yes      |            |         |                                                            |
| `email`       | email                   | yes      |            |         |                                                            |
| `full_name`   | string                  | yes      |            |         |                                                            |
| `status`      | enum (Active, Inactive) | yes      |            | Active  |                                                            |
| `invite_sent` | boolean                 | yes      |            |         | False if the invite email failed to send; Admin may resend |

#### `UserProjectMembershipDTO`

_A project a user belongs to (admin view)_

| Field        | Type              | Required | Validation | Default | Description |
| ------------ | ----------------- | -------- | ---------- | ------- | ----------- |
| `project_id` | string            | yes      |            |         |             |
| `name`       | string            | yes      |            |         |             |
| `role`       | enum (PM, Member) | yes      |            |         |             |
| `joined_at`  | datetime          | yes      |            |         |             |

#### `UserDetailResponse`

_Admin view of a single user_

| Field        | Type                             | Required | Validation | Default | Description  |
| ------------ | -------------------------------- | -------- | ---------- | ------- | ------------ |
| `id`         | string                           | yes      |            |         |              |
| `email`      | email                            | yes      |            |         |              |
| `full_name`  | string                           | yes      |            |         |              |
| `is_admin`   | boolean                          | yes      |            |         |              |
| `status`     | enum (Active, Inactive)          | yes      |            |         |              |
| `skill_tags` | array → string                   | yes      |            |         |              |
| `projects`   | array → UserProjectMembershipDTO | yes      |            |         | May be empty |
| `created_at` | datetime                         | yes      |            |         |              |

#### `UpdateUserStatusRequest`

_Activate/deactivate a user (admin)_

| Field    | Type                    | Required | Validation         | Default | Description |
| -------- | ----------------------- | -------- | ------------------ | ------- | ----------- |
| `status` | enum (Active, Inactive) | yes      | `USER_STATUS_ENUM` |         |             |

#### `UpdateUserRoleRequest`

_Replace skill tags and/or global admin flag (admin, PUT semantics)_

| Field        | Type           | Required | Validation         | Default | Description                                             |
| ------------ | -------------- | -------- | ------------------ | ------- | ------------------------------------------------------- |
| `skill_tags` | array → string | no       | `SKILL_TAGS_ARRAY` |         | At least one of `skill_tags`/`is_admin` must be present |
| `is_admin`   | boolean        | no       |                    |         | Full replace, not merge                                 |

#### `ProjectPipelineProgressRef`

_Opaque pointer to pipeline progress; owned by the Agent/Workflow module_

| Field          | Type   | Required | Validation | Default | Description                                                    |
| -------------- | ------ | -------- | ---------- | ------- | -------------------------------------------------------------- |
| `current_step` | string | no       |            |         | Out of scope for this document set — see Agent/Workflow module |

#### `WorkflowStepDTO`

_One step's static role-derived capabilities — see the Workflow Lanes & Steps master-data table above for `step`/`order`/optional_

| Field      | Type    | Required | Validation | Default | Description                                                      |
| ---------- | ------- | -------- | ---------- | ------- | ---------------------------------------------------------------- |
| `step`     | string  | yes      |            |         | Step code, e.g. `extract`, `wbs`, `hld`                          |
| `order`    | integer | yes      |            |         | Execution order within the lane                                  |
| `can_run`  | boolean | yes      |            |         | True for Admin, PM and Member                                    |
| `can_save` | boolean | yes      |            |         | True for Admin/PM; always false for Member                       |
| `can_skip` | boolean | yes      |            |         | True only on `nfr`/`risk` and only for Admin/PM; false otherwise |

#### `WorkflowLaneDTO`

_One lane grouping its ordered steps_

| Field   | Type                                         | Required | Validation | Default | Description                                                                         |
| ------- | -------------------------------------------- | -------- | ---------- | ------- | ----------------------------------------------------------------------------------- |
| `lane`  | enum (requirement, planning, design, report) | yes      |            |         | Fixed master-data lane name                                                         |
| `steps` | array → WorkflowStepDTO                      | yes      |            |         | Ordered per the master-data table; `planning` has 2 entries in v1 (`jira` excluded) |

#### `MyProjectRoleDTO`

_A project the caller belongs to, with role, lane names and current status — includes `Archived` memberships (FE uses `status` to render them read-only)_

| Field        | Type                    | Required | Validation | Default | Description                                                                                                                                                                                                                                        |
| ------------ | ----------------------- | -------- | ---------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project_id` | string                  | yes      |            |         |                                                                                                                                                                                                                                                    |
| `name`       | string                  | yes      |            |         |                                                                                                                                                                                                                                                    |
| `role`       | enum (PM, Member)       | yes      |            |         |                                                                                                                                                                                                                                                    |
| `status`     | enum (Active, Archived) | yes      |            |         | Live project status; write actions on `Archived` projects are still rejected by each write endpoint regardless of this cache — see `MOD_004`                                                                                                       |
| `lanes`      | array → string          | yes      |            |         | Fixed master-data lane names (`requirement`, `planning`, `design`, `report`); identical for every project/user — full step-level detail (per-step `can_run`/`can_save`/`can_skip`) is in `ProjectPermissionResponse.agent_lanes` (`FEAT_PERM_002`) |

#### `MyProjectsFilter`

_Query filter for the my-projects lookup — extends `PaginationFilterDto`_

| Field       | Type             | Required | Validation       | Default | Description                                   |
| ----------- | ---------------- | -------- | ---------------- | ------- | --------------------------------------------- |
| `limit`     | integer          | no       | `min:1`          | 10      | Page size, for load-more paging               |
| `offset`    | integer          | no       | `min:0`          | 0       | Zero-based row offset                         |
| `sortField` | string           | no       |                  |         | e.g. `name`, `joinedAt`                       |
| `sortType`  | enum (ASC, DESC) | no       | `SORT_TYPE_ENUM` | DESC    |                                               |
| `keyword`   | string           | no       |                  |         | Filters by project name (contains/startswith) |
| `createdAt` | date             | no       |                  |         |                                               |
| `user_id`   | string           | no       |                  |         | Admin only when different from the caller     |

#### `MyProjectsResponse`

_Bootstrap payload: caller identity + a page of every project/role they belong to (any status) — paginated for load-more. Warmed server-side at login (`MOD_001`, `FEAT_AUTH_001`) so the first call after login is a cache hit._

| Field      | Type                     | Required | Validation | Default | Description                                                                                                                                                                                            |
| ---------- | ------------------------ | -------- | ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `user_id`  | string                   | yes      |            |         |                                                                                                                                                                                                        |
| `is_admin` | boolean                  | yes      |            |         |                                                                                                                                                                                                        |
| `projects` | array → MyProjectRoleDTO | yes      |            |         | Includes both `Active` and `Archived` memberships, each carrying its own `status`. For Admin, this is the Admin's own memberships, not every project system-wide (use `MOD_004` project list for that) |
| `total`    | integer                  | yes      |            |         | Total matching rows (any status), ignoring `limit`/`offset`                                                                                                                                            |
| `offset`   | integer                  | yes      |            |         | Echoes the request `offset`                                                                                                                                                                            |
| `limit`    | integer                  | yes      |            |         | Echoes the request `limit`                                                                                                                                                                             |

#### `ProjectPermissionResponse`

_Caller's role in one project plus the full per-step permission matrix, grouped by lane_

| Field         | Type                    | Required | Validation | Default | Description                                                                                                                                        |
| ------------- | ----------------------- | -------- | ---------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `project_id`  | string                  | yes      |            |         |                                                                                                                                                    |
| `role`        | enum (PM, Member)       | yes      |            |         |                                                                                                                                                    |
| `agent_lanes` | array → WorkflowLaneDTO | yes      |            |         | Static role-derived matrix; excludes runtime status (`Locked`/`Draft`/`Saved`/`Skipped`), which is owned by the out-of-scope Agent/Workflow module |

#### `ProjectListItemDTO`

_Project row, scoped to the caller's visibility_

| Field               | Type                                | Required | Validation  | Default | Description                                         |
| ------------------- | ----------------------------------- | -------- | ----------- | ------- | --------------------------------------------------- |
| `id`                | string                              | yes      |             |         |                                                     |
| `name`              | string                              | yes      |             |         |                                                     |
| `description`       | string                              | no       | `TEXT_LONG` |         |                                                     |
| `status`            | enum (Active, Archived)             | yes      |             |         |                                                     |
| `my_role`           | enum (PM, Member)                   | no       |             |         | Absent when caller is Admin viewing via global list |
| `pipeline_progress` | object → ProjectPipelineProgressRef | no       |             |         | Out of scope for this document set                  |
| `member_count`      | integer                             | yes      |             |         |                                                     |
| `artifact_count`    | integer                             | yes      |             |         |                                                     |
| `created_at`        | datetime                            | yes      |             |         |                                                     |

#### `ProjectFilter`

_Project list filter — extends `PaginationFilterDto`_

| Field       | Type                    | Required | Validation       | Default | Description              |
| ----------- | ----------------------- | -------- | ---------------- | ------- | ------------------------ |
| `limit`     | integer                 | no       | `min:1`          | 10      |                          |
| `offset`    | integer                 | no       | `min:0`          | 0       |                          |
| `sortField` | string                  | no       |                  |         | e.g. `createdAt`, `name` |
| `sortType`  | enum (ASC, DESC)        | no       | `SORT_TYPE_ENUM` | DESC    |                          |
| `keyword`   | string                  | no       |                  |         | Matches project name     |
| `createdAt` | date                    | no       |                  |         |                          |
| `status`    | enum (Active, Archived) | no       |                  |         |                          |

#### `ProjectListResponse`

_Paginated project list_

| Field    | Type                       | Required | Validation | Default | Description                 |
| -------- | -------------------------- | -------- | ---------- | ------- | --------------------------- |
| `items`  | array → ProjectListItemDTO | yes      |            |         |                             |
| `total`  | integer                    | yes      |            |         |                             |
| `offset` | integer                    | yes      |            |         | Echoes the request `offset` |
| `limit`  | integer                    | yes      |            |         | Echoes the request `limit`  |

#### `InitialMemberDTO`

_Member to attach at project-creation time_

| Field     | Type              | Required | Validation          | Default | Description |
| --------- | ----------------- | -------- | ------------------- | ------- | ----------- |
| `user_id` | string            | yes      |                     |         |             |
| `role`    | enum (PM, Member) | yes      | `PROJECT_ROLE_ENUM` |         |             |

#### `CreateProjectRequest`

_Create a new project (admin)_

| Field             | Type                     | Required | Validation              | Default | Description                           |
| ----------------- | ------------------------ | -------- | ----------------------- | ------- | ------------------------------------- |
| `name`            | string                   | yes      | `PROJECT_NAME_REQUIRED` |         | Unique system-wide                    |
| `description`     | string                   | no       | `TEXT_LONG`             |         |                                       |
| `initial_members` | array → InitialMemberDTO | no       |                         |         | Creator is not auto-added as a member |

#### `ProjectDTO`

_Project detail / mutation result_

| Field               | Type                                | Required | Validation | Default | Description                                          |
| ------------------- | ----------------------------------- | -------- | ---------- | ------- | ---------------------------------------------------- |
| `id`                | string                              | yes      |            |         |                                                      |
| `name`              | string                              | yes      |            |         |                                                      |
| `description`       | string                              | no       |            |         |                                                      |
| `status`            | enum (Active, Archived)             | yes      |            | Active  |                                                      |
| `namespace`         | string                              | yes      |            |         | RAG vector-store namespace; immutable after creation |
| `pipeline_progress` | object → ProjectPipelineProgressRef | no       |            |         | Out of scope for this document set                   |

#### `UpdateProjectStatusRequest`

_Archive/restore a project_

| Field    | Type                    | Required | Validation            | Default | Description |
| -------- | ----------------------- | -------- | --------------------- | ------- | ----------- |
| `status` | enum (Active, Archived) | yes      | `PROJECT_STATUS_ENUM` |         |             |

#### `UpdateProjectDisplayInfoRequest`

_Editable project display fields_

| Field         | Type   | Required | Validation              | Default | Description                 |
| ------------- | ------ | -------- | ----------------------- | ------- | --------------------------- |
| `name`        | string | no       | `PROJECT_NAME_REQUIRED` |         | At least one field required |
| `description` | string | no       | `TEXT_LONG`             |         |                             |
| `client_name` | string | no       | `TEXT_SHORT`            |         |                             |

#### `ProjectMemberDTO`

_A project membership row_

| Field       | Type              | Required | Validation | Default | Description |
| ----------- | ----------------- | -------- | ---------- | ------- | ----------- |
| `user_id`   | string            | yes      |            |         |             |
| `full_name` | string            | yes      |            |         |             |
| `role`      | enum (PM, Member) | yes      |            |         |             |
| `joined_at` | datetime          | yes      |            |         |             |

#### `AddMemberRequest`

_Add a user to a project with a role_

| Field     | Type              | Required | Validation          | Default | Description                        |
| --------- | ----------------- | -------- | ------------------- | ------- | ---------------------------------- |
| `user_id` | string            | yes      | `required`          |         |                                    |
| `role`    | enum (PM, Member) | yes      | `PROJECT_ROLE_ENUM` |         | PM caller may only submit `Member` |

#### `MemberListResponse`

_Updated member list after add/remove_

| Field     | Type                     | Required | Validation | Default | Description |
| --------- | ------------------------ | -------- | ---------- | ------- | ----------- |
| `members` | array → ProjectMemberDTO | yes      |            |         |             |

#### `AvailableUserDTO`

_A user not yet in the project (member-add picker)_

| Field       | Type   | Required | Validation | Default | Description |
| ----------- | ------ | -------- | ---------- | ------- | ----------- |
| `id`        | string | yes      |            |         |             |
| `full_name` | string | yes      |            |         |             |
| `email`     | email  | yes      |            |         |             |

#### `AvailableUserFilter`

_Member-add picker filter — extends `PaginationFilterDto` with no additional fields_

| Field       | Type             | Required | Validation       | Default | Description        |
| ----------- | ---------------- | -------- | ---------------- | ------- | ------------------ |
| `limit`     | integer          | no       | `min:1`          | 10      |                    |
| `offset`    | integer          | no       | `min:0`          | 0       |                    |
| `sortField` | string           | no       |                  |         |                    |
| `sortType`  | enum (ASC, DESC) | no       | `SORT_TYPE_ENUM` | DESC    |                    |
| `keyword`   | string           | no       |                  |         | Matches name/email |
| `createdAt` | date             | no       |                  |         |                    |

#### `AvailableUserListResponse`

_Paginated picker list_

| Field    | Type                     | Required | Validation | Default | Description                 |
| -------- | ------------------------ | -------- | ---------- | ------- | --------------------------- |
| `items`  | array → AvailableUserDTO | yes      |            |         |                             |
| `total`  | integer                  | yes      |            |         |                             |
| `offset` | integer                  | yes      |            |         | Echoes the request `offset` |
| `limit`  | integer                  | yes      |            |         | Echoes the request `limit`  |

#### `ArtifactUploaderDTO`

_Who uploaded an artifact_

| Field       | Type   | Required | Validation | Default | Description |
| ----------- | ------ | -------- | ---------- | ------- | ----------- |
| `user_id`   | string | yes      |            |         |             |
| `full_name` | string | yes      |            |         |             |

#### `ArtifactDTO`

_An uploaded requirement document_

| Field             | Type                                | Required | Validation | Default | Description                           |
| ----------------- | ----------------------------------- | -------- | ---------- | ------- | ------------------------------------- |
| `id`              | string                              | yes      |            |         |                                       |
| `file_name`       | string                              | yes      |            |         |                                       |
| `file_size`       | integer                             | yes      |            |         | Bytes                                 |
| `mime_type`       | string                              | yes      |            |         |                                       |
| `ingest_status`   | enum (Processing, Ingested, Failed) | yes      |            |         |                                       |
| `detect_lang`     | string                              | no       |            |         | Populated once ingested, e.g. `EN/VI` |
| `sections`        | integer                             | no       |            |         | Populated once ingested               |
| `chunks_embedded` | integer                             | no       |            |         | Populated once ingested               |
| `uploaded_by`     | object → ArtifactUploaderDTO        | yes      |            |         |                                       |
| `uploaded_at`     | datetime                            | yes      |            |         |                                       |

#### `ArtifactListResponse`

_List of artifacts in a project. Query accepts `PaginationFilterDto` (`limit`, `offset`, `sortField`, `sortType`, `keyword`, `createdAt`)._

| Field    | Type                | Required | Validation | Default | Description                 |
| -------- | ------------------- | -------- | ---------- | ------- | --------------------------- |
| `items`  | array → ArtifactDTO | yes      |            |         |                             |
| `total`  | integer             | yes      |            |         |                             |
| `offset` | integer             | yes      |            |         | Echoes the request `offset` |
| `limit`  | integer             | yes      |            |         | Echoes the request `limit`  |

#### `UploadArtifactRequest`

_Multipart file batch upload_

| Field   | Type         | Required | Validation                             | Default | Description                     |
| ------- | ------------ | -------- | -------------------------------------- | ------- | ------------------------------- |
| `files` | array → file | yes      | `ARTIFACT_FILE`, `ARTIFACT_BATCH_SIZE` |         | Max 10 files/request, 50MB/file |

#### `UploadArtifactResultItemDTO`

_Per-file result of an upload batch_

| Field           | Type              | Required | Validation | Default | Description                      |
| --------------- | ----------------- | -------- | ---------- | ------- | -------------------------------- |
| `id`            | string            | no       |            |         | Present when accepted            |
| `file_name`     | string            | yes      |            |         |                                  |
| `ingest_status` | enum (Processing) | no       |            |         | Present when accepted            |
| `rejected`      | boolean           | no       |            |         | True when this file was rejected |
| `error_code`    | string            | no       |            |         | Present when `rejected = true`   |
| `message`       | string            | no       |            |         | Present when `rejected = true`   |

#### `UploadArtifactResponse`

_Mixed accepted/rejected batch result_

| Field   | Type                                | Required | Validation | Default | Description |
| ------- | ----------------------------------- | -------- | ---------- | ------- | ----------- |
| `items` | array → UploadArtifactResultItemDTO | yes      |            |         |             |

### Email Templates

| Key                    | Subject                         | Body                                                                                                                                |
| ---------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `PASSWORD_RESET_EMAIL` | Reset your EkoFrame password    | Use the link below to reset your password. It expires in 30 minutes. {{reset_link}} If you did not request this, ignore this email. |
| `USER_INVITE_EMAIL`    | You've been invited to EkoFrame | An administrator created an account for you. Use the link below to set your password. It expires in 30 minutes. {{reset_link}}      |

## Actors

| Actor      | Description                                                                          | Permissions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Guest**  | Unauthenticated visitor                                                              | `login`, `forgot_password`, `reset_password`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| **Admin**  | Global system administrator; sees and manages every user and project                 | `login`, `refresh_session`, `view_own_profile`, `change_own_password`, `update_own_profile`, `list_users`, `create_user`, `view_user_detail`, `update_user_status`, `update_user_role`, `list_projects` (all), `create_project`, `add_member` (any role, any project), `remove_member` (any project), `list_available_users` (any project), `update_project_status` (any project), `update_project_display_info` (any project), `list_artifacts` (any project), `upload_artifact` (any project), `view_my_projects_roles` (self or any user), `view_project_permissions` (any project) |
| **PM**     | Project role: manages one or more projects they lead                                 | `login`, `refresh_session`, `view_own_profile`, `change_own_password`, `update_own_profile`, `list_projects` (own), `add_member` (`Member` role only, own project), `remove_member` (own project, not self, not the last PM), `list_available_users` (own project), `update_project_status` (own project), `update_project_display_info` (own project), `list_artifacts` (own project), `upload_artifact` (own project), `view_my_projects_roles` (self), `view_project_permissions` (own project)                                                                                     |
| **Member** | Project role: contributes to one or more projects without membership/admin authority | `login`, `refresh_session`, `view_own_profile`, `change_own_password`, `update_own_profile`, `list_projects` (own), `list_artifacts` (own project), `upload_artifact` (own project), `view_my_projects_roles` (self), `view_project_permissions` (own project)                                                                                                                                                                                                                                                                                                                         |

# Modules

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

## MOD_004 — Project Management

Projects are the unit of isolation for artifacts, pipeline state and permissions. This module covers listing/creating projects, editing their status and display info, and managing membership (add/remove/browse-available), enforced under a strict `Admin` (global) vs. `PM` (own project only) authorization split.

**Related WBS IDs:** FEAT-EKO-005, FEAT-EKO-006, FEAT-EKO-007

### FEAT_PRJ_001 — Project List & Create

List projects scoped to the caller's visibility (Admin sees all, PM/Member see only their memberships), and let Admin create a new project with an isolated RAG namespace and an initial pipeline state.

- **Priority:** must_have
- **Actors:** Admin, PM, Member
- **Related WBS IDs:** FEAT-EKO-005

**User Stories**

- `US_FEAT_PRJ_001_01` — As a logged-in user, I want to see the projects I belong to (or all projects, if I'm an Admin), so that I can pick where to work.
- `US_FEAT_PRJ_001_02` — As an **Admin**, I want to create a new project with initial members, so that a team can start working in an isolated workspace.

**Acceptance Criteria**

- `AC_FEAT_PRJ_001_01` — Given the caller is Admin, When the project list is requested, Then every project in the system is returned
- `AC_FEAT_PRJ_001_02` — Given the caller is PM or Member, When the project list is requested, Then only projects they have an active membership in are returned, each annotated with their `role` in that project
- `AC_FEAT_PRJ_001_03` — Given a unique `name`, When a project is created, Then it is created with `status: Active`, a system-generated, immutable `namespace`, and any `initial_members` attached
- `AC_FEAT_PRJ_001_04` — Given `name` collides with an existing project, When creation is attempted, Then it is rejected as a conflict
- `AC_FEAT_PRJ_001_05` — Given the RAG vector-store namespace fails to provision during creation, When that failure occurs, Then the entire project creation is rolled back (no orphaned project without a namespace)

**Business Rules**

- `BR_FEAT_PRJ_001_01` — Data isolation is mandatory: a non-Admin caller never sees a project they are not a member of
- `BR_FEAT_PRJ_001_02` — Every project row for a non-Admin caller includes their `role` in that project, so FE can show/hide actions without a second call
- `BR_FEAT_PRJ_001_03` — Only Admin may create a project
- `BR_FEAT_PRJ_001_04` — `name` is unique system-wide
- `BR_FEAT_PRJ_001_05` — The RAG namespace is generated automatically at creation and can never be changed afterward (isolation guarantee)
- `BR_FEAT_PRJ_001_06` — The creating Admin is **not** automatically added as a member — membership must be explicit, either via `initial_members` at creation or added afterward (`FEAT_PRJ_003`)

**API Contracts**

| Name           | Method | Endpoint        | Request                   | Success → data                              | Error code → message                           |
| -------------- | ------ | --------------- | ------------------------- | ------------------------------------------- | ---------------------------------------------- |
| List projects  | GET    | `/api/projects` | query ProjectFilter       | `OPERATION_SUCCESS` → `ProjectListResponse` | `UNAUTHORIZED` → `SESSION_EXPIRED`             |
| Create project | POST   | `/api/projects` | body CreateProjectRequest | `PROJECT_CREATED` → `ProjectDTO`            | `PROJECT_NAME_EXISTS` → `VALIDATION_ERROR_MSG` |

**UI Spec**

- **Screen `SCR_PRJ_001` — Project List** (web): Landing screen after login; filterable project list (reuse DataTable), create-project form (Admin only)
  - Components: data_table/`projects_table`, form/`create_project_form`
  - User flow:
    1. User opens the app → Load the visibility-scoped project list
    2. Admin creates a project, optionally with initial members → Validate uniqueness, provision namespace, create pipeline state, attach members
  - Field validations: `name`→`PROJECT_NAME_REQUIRED`, `description`→`TEXT_LONG`

**Edge Cases**

- Caller has no project memberships → `items: []`; FE shows guidance to contact an Admin
- `name` already exists → `PROJECT_NAME_EXISTS`
- Namespace provisioning fails → creation rolls back entirely; no partial project is left behind

### FEAT_PRJ_002 — Project Status & Display Info

Archive/restore a project (`Active` ↔ `Archived`) and edit its display fields (`name`, `description`, `client_name`), both restricted to Admin or the PM of that specific project.

- **Priority:** must_have
- **Actors:** Admin, PM
- **Related WBS IDs:** FEAT-EKO-006

**User Stories**

- `US_FEAT_PRJ_002_01` — As an **Admin** or the project's **PM**, I want to archive/restore a project, so that finished or paused work stops accepting writes without being deleted.
- `US_FEAT_PRJ_002_02` — As an **Admin** or the project's **PM**, I want to edit a project's display information, so that its name/description/client stay accurate.

**Acceptance Criteria**

- `AC_FEAT_PRJ_002_01` — Given the caller is Admin, or PM of that project, When `status` is updated, Then the project's status changes and reads still work normally
- `AC_FEAT_PRJ_002_02` — Given a project is `Archived`, When any write action anywhere in the system targets that project (upload artifact, add/remove member, edit display info, etc.), Then it is rejected as a conflict; read actions continue to work
- `AC_FEAT_PRJ_002_03` — Given at least one of `name`/`description`/`client_name` is present, When display info is updated, Then the changed fields are persisted and returned
- `AC_FEAT_PRJ_002_04` — Given an empty body, When display info update is submitted, Then it is rejected
- `AC_FEAT_PRJ_002_05` — Given two write requests target the same `project_id` at the same time (any mix of status update, display-info update, add member, remove member), When processed, Then a project-level cache lock serializes them — the second request waits for the first to complete and then applies against the latest state; no `409` is returned for this reason alone

**Business Rules**

- `BR_FEAT_PRJ_002_01` — PM may only archive/restore or edit display info for a project where they hold the `PM` role; Admin may act on any project
- `BR_FEAT_PRJ_002_02` — An `Archived` project is read-only system-wide **except for the status-update endpoint itself**: every other write endpoint across every in-scope module (artifact upload, add member, remove member, update display info, etc.) must check `project.status == Active` first and reject with a conflict if not
- `BR_FEAT_PRJ_002_03` — Restore (`Archived` → `Active`) reuses the same status endpoint; there is no separate restore endpoint
- `BR_FEAT_PRJ_002_04` — This feature's status endpoint is dedicated to `status` only; renaming or other display-field edits go through the display-info endpoint (`PR7`), and vice versa — they are intentionally separate endpoints
- `BR_FEAT_PRJ_002_05` — Changing `name` via display-info update is subject to the same system-wide uniqueness rule as creation
- `BR_FEAT_PRJ_002_06` — Both endpoints in this feature acquire a short-lived **cache lock** (Redis, key `lock:project:{project_id}`) before reading+writing the project, holding it for the duration of the update — the same lock guards `FEAT_PRJ_003`'s add-member/remove-member writes, so all four write paths on a given project are mutually serialized, not just each individually. This is last-write-wins **serialized through the lock**, not an optimistic-lock/version conflict, matching the pattern established for `MOD_003`'s user role-update (`BR_FEAT_USR_002_07`); a request that cannot acquire the lock within a short timeout fails with `LOCK_TIMEOUT` rather than corrupting state
- `BR_FEAT_PRJ_002_07` — A status change does **not** invalidate the Permission module's cache (`MOD_006` `FEAT_PERM_001`) — that cache tracks project _membership_, not project _status_, and is only invalidated by add/remove-member. This endpoint's own authorization (caller is Admin, or PM of this project) is a direct membership/role check, not a cache lookup, so it works correctly on `Archived` projects regardless

**API Contracts**

| Name                        | Method | Endpoint                            | Request                              | Success → data                          | Error code → message                                                                                                         |
| --------------------------- | ------ | ----------------------------------- | ------------------------------------ | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Update project status       | PATCH  | `/api/projects/{project_id}/status` | body UpdateProjectStatusRequest      | `PROJECT_STATUS_UPDATED` → `ProjectDTO` | `FORBIDDEN` → `PERMISSION_DENIED`; `PROJECT_NOT_FOUND` → `NOT_FOUND`; `LOCK_TIMEOUT` → `LOCK_TIMEOUT_MSG`                    |
| Update project display info | PATCH  | `/api/projects/{project_id}`        | body UpdateProjectDisplayInfoRequest | `PROJECT_UPDATED` → `ProjectDTO`        | `PROJECT_NAME_EXISTS` → `VALIDATION_ERROR_MSG`; `PROJECT_ARCHIVED` → `PROJECT_ARCHIVED`; `LOCK_TIMEOUT` → `LOCK_TIMEOUT_MSG` |

**UI Spec**

- **Screen `SCR_PRJ_002` — Project Detail** (web): Project header with Archive/Restore action and an editable display-info form
  - Components: info_card/`project_header`, button/`archive_toggle_button`, form/`edit_display_info_form`
  - User flow:
    1. Admin/PM opens Project Detail → Load project
    2. Admin/PM toggles Archive/Restore → Confirm, update status
    3. Admin/PM edits name/description/client and saves → Validate uniqueness (if renaming) and archive state, persist changes
  - Field validations: `status`→`PROJECT_STATUS_ENUM`, `name`→`PROJECT_NAME_REQUIRED`, `description`→`TEXT_LONG`, `client_name`→`TEXT_SHORT`

**Edge Cases**

- Caller is neither Admin nor PM of the target project → `FORBIDDEN`
- Unknown `project_id` → `PROJECT_NOT_FOUND`
- Renaming to a name already in use → `PROJECT_NAME_EXISTS`
- Any write attempted on an `Archived` project → `PROJECT_ARCHIVED`
- A project is archived while a step is mid-run (draft not yet confirmed) → archiving is still allowed; the draft is unaffected by this module and is governed by the (out-of-scope) Agent/Workflow module's own cache lifecycle
- Two write requests (status, display-info, or member changes) hit the same `project_id` simultaneously → the second blocks on `lock:project:{project_id}` and applies after the first completes; a stuck lock past the timeout returns `LOCK_TIMEOUT` instead of waiting indefinitely
- A project is archived or restored → every member's Permission-cache (`FEAT_PERM_001`) row for that project keeps its old `status` value until the ~5-minute TTL naturally expires (see `BR_FEAT_PERM_001_08` in `MOD_006`); this is display-only staleness, since this endpoint's own write-gate and every other write endpoint always check the live `project.status`

### FEAT_PRJ_003 — Project Member Management

Add a member with a role, remove a member (soft-remove, history preserved), and browse users not yet in the project for the add-member picker.

- **Priority:** must_have
- **Actors:** Admin, PM
- **Related WBS IDs:** FEAT-EKO-007

**User Stories**

- `US_FEAT_PRJ_003_01` — As an **Admin** or the project's **PM**, I want to add a user to the project with a specific role, so that they can start contributing.
- `US_FEAT_PRJ_003_02` — As an **Admin** or the project's **PM**, I want to remove a member while preserving their historical attribution, so that the project roster stays accurate without losing audit trail.
- `US_FEAT_PRJ_003_03` — As an **Admin** or the project's **PM**, I want to search users who are not yet in the project, so that I can quickly pick who to add.

**Acceptance Criteria**

- `AC_FEAT_PRJ_003_01` — Given a target user not already a member and a `role`, When added by Admin, Then the membership is created with either role, and the new member's Permission-cache (`FEAT_PERM_001`) is invalidated immediately so the project appears on their next my-projects call; When added by PM, Then only `role: Member` is accepted
- `AC_FEAT_PRJ_003_02` — Given the target user is already an active member, When add-member is attempted, Then it is rejected as a conflict
- `AC_FEAT_PRJ_003_03` — Given a member is removed, When processed, Then the membership is soft-removed (marked inactive, not hard-deleted) and any cached permission entries for that user/project are invalidated immediately
- `AC_FEAT_PRJ_003_04` — Given the caller attempts to remove themselves, When submitted, Then it is rejected
- `AC_FEAT_PRJ_003_05` — Given removing a member would leave the project with zero active PMs, When submitted, Then it is rejected as a conflict
- `AC_FEAT_PRJ_003_06` — Given a `keyword` term, When the available-users picker is queried, Then only `Active` users who are not already an active member of the project are returned
- `AC_FEAT_PRJ_003_07` — Given two "remove member" requests for two different PMs of the same project submitted at the same time, When processed, Then the project-level cache lock serializes them so the `LAST_PM_REQUIRED` check on the second request evaluates against the membership state left by the first — it is never evaluated against a stale snapshot that lets both removals succeed and leave zero active PMs

**Business Rules**

- `BR_FEAT_PRJ_003_01` — PM may only add/remove members on a project where they hold the `PM` role for that project; Admin may act on any project
- `BR_FEAT_PRJ_003_02` — PM may only assign `role: Member` when adding — only Admin may assign `role: PM` (prevents a PM from cloning management authority)
- `BR_FEAT_PRJ_003_03` — A user holds exactly one role per project (no dual role); adding to an `Archived` project is rejected (`PROJECT_ARCHIVED`)
- `BR_FEAT_PRJ_003_04` — There is no dedicated "change role" endpoint in MVP — to change a member's role, remove them (`PR5`) then re-add with the new role (`PR3`)
- `BR_FEAT_PRJ_003_05` — A member cannot remove themselves from the project; the caller must ask another PM/Admin
- `BR_FEAT_PRJ_003_06` — Removing a member is a soft-delete (`project_membership.status = Inactive`); artifacts, saved outputs, and other historical attribution created by that user remain unchanged (`uploaded_by`/`reviewed_by`/etc. are not rewritten)
- `BR_FEAT_PRJ_003_07` — Both adding and removing a member invalidate that user's Permission-module cache (`perm:{user_id}`, `MOD_006` `FEAT_PERM_001`) immediately, rather than waiting for the ~5-minute cache TTL to expire — added members see the new project on their very next my-projects call, and removed members are rejected right away rather than through a stale cache
- `BR_FEAT_PRJ_003_08` — The available-users picker only returns `Active` users; an `Inactive` user must first be reactivated (`FEAT_USR_002`) before being added to a project
- `BR_FEAT_PRJ_003_09` — The picker remains readable on an `Archived` project (read-only exception); only the actual add-member write is blocked by `PROJECT_ARCHIVED`
- `BR_FEAT_PRJ_003_10` — Adding a user to a project from the User Management screen (`US4`) uses this exact add-member endpoint — it is the same operation with a different UI entry point, not a separate API
- `BR_FEAT_PRJ_003_11` — Add-member and remove-member both acquire the same project-level **cache lock** as `FEAT_PRJ_002` (Redis, key `lock:project:{project_id}`) before evaluating their invariant checks (`ALREADY_MEMBER`, `LAST_PM_REQUIRED`) and writing — this is what makes those checks race-safe under concurrent requests, not just a courtesy against lost writes; a request that cannot acquire the lock within a short timeout fails with `LOCK_TIMEOUT`

**API Contracts**

| Name                       | Method | Endpoint                                       | Request                   | Success → data                                    | Error code → message                                                                                                                                                   |
| -------------------------- | ------ | ---------------------------------------------- | ------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add member                 | POST   | `/api/projects/{project_id}/members`           | body AddMemberRequest     | `MEMBER_ADDED` → `MemberListResponse`             | `ROLE_ASSIGN_DENIED` → `VALIDATION_ERROR_MSG`; `ALREADY_MEMBER` → `VALIDATION_ERROR_MSG`; `PROJECT_ARCHIVED` → `PROJECT_ARCHIVED`; `LOCK_TIMEOUT` → `LOCK_TIMEOUT_MSG` |
| Remove member              | DELETE | `/api/projects/{project_id}/members/{user_id}` | —                         | `MEMBER_REMOVED` → `MemberListResponse`           | `SELF_REMOVE_DENIED` → `VALIDATION_ERROR_MSG`; `LAST_PM_REQUIRED` → `VALIDATION_ERROR_MSG`; `LOCK_TIMEOUT` → `LOCK_TIMEOUT_MSG`                                        |
| List users outside project | GET    | `/api/projects/{project_id}/member-add`        | query AvailableUserFilter | `OPERATION_SUCCESS` → `AvailableUserListResponse` | `FORBIDDEN` → `PERMISSION_DENIED`                                                                                                                                      |

**UI Spec**

- **Screen `SCR_PRJ_003` — Members Tab** (web): Member list with role badges, remove action, and an "Add member" modal backed by the available-users picker
  - Components: data_table/`members_table`, modal/`add_member_modal`, search_input/`available_users_search`, button/`remove_member_button`
  - User flow:
    1. Admin/PM opens the Members tab → Load current members
    2. Admin/PM opens "Add member" and searches → Load users not yet in the project
    3. Admin/PM picks a user and a role → Validate role-assignment rule, create membership
    4. Admin/PM removes a member → Confirm, validate last-PM/self-remove rules, soft-remove
  - Field validations: `user_id`→`required`, `role`→`PROJECT_ROLE_ENUM`

**Notifications**

- trigger `member_added` → `OPERATION_SUCCESS`

**Edge Cases**

- PM attempts to assign `role: PM` → `ROLE_ASSIGN_DENIED`
- Target user is already a member → `ALREADY_MEMBER`
- Caller tries to remove themselves → `SELF_REMOVE_DENIED`
- Removal would leave zero active PMs → `LAST_PM_REQUIRED`
- Search matches no available user → `items: []`, `total: 0`
- Picker queried on an `Archived` project → still readable; the subsequent add-member write is what gets blocked
- Two PMs of the same project each try to remove the other at the same time → `lock:project:{project_id}` serializes them; whichever acquires the lock first removes the other and the lock is released, then the second request re-evaluates `LAST_PM_REQUIRED` against that now-current state (rejecting if it would leave zero active PMs) instead of racing on stale data

**Dependencies**

- `MOD_003` — User Management's "Add user to project" action (`US4`) invokes this feature's add-member endpoint rather than a User-Management-owned one
- `MOD_006` — Every write in this feature (add/remove member) must invalidate that user's Permission-module cache entries immediately; project role for Admin/PM authorization checks throughout this module is resolved via `MOD_006`

## MOD_005 — Artifact (Requirement Document Input)

Upload and list the requirement documents a project's team feeds into the AI pipeline as source material. Function codes `AR1`/`AR2` are retained from the source spec; the display label is **"Requirement Document"** — the term **"Artifact"** is reserved for a step's confirmed _output_ (owned by the out-of-scope Agent/Workflow module, no dedicated table/API yet).

**Related WBS IDs:** FEAT-EKO-008

### FEAT_ART_001 — Artifact List & Upload

List requirement documents already uploaded to a project with their ingest status, and upload up to 10 files per request for asynchronous per-file ingestion into the project's isolated vector-store namespace.

- **Priority:** must_have
- **Actors:** Admin, PM, Member
- **Related WBS IDs:** FEAT-EKO-008

**User Stories**

- `US_FEAT_ART_001_01` — As a project member, I want to see every document uploaded to my project and its ingest status, so that I know what source material the pipeline can use.
- `US_FEAT_ART_001_02` — As a project member, I want to upload one or more requirement documents at once, so that I can quickly feed the pipeline without waiting on each file individually.

**Acceptance Criteria**

- `AC_FEAT_ART_001_01` — Given the caller is a member of the project, When the artifact list is requested, Then only artifacts belonging to that project are returned, each with `ingest_status`, section/chunk counts, uploader and timestamp
- `AC_FEAT_ART_001_02` — Given a batch of 1–10 files each in an allowed format and ≤ 50MB, When uploaded, Then each valid file is accepted individually (`Processing`), each invalid file is marked `rejected` with its own error code/message, and valid files in the same batch are unaffected by the rejected ones
- `AC_FEAT_ART_001_03` — Given every file in a batch is invalid, When uploaded, Then the whole request is rejected with `400`
- `AC_FEAT_ART_001_04` — Given at least one file is valid, When uploaded, Then the response is `202 Accepted` with a mixed array of `Processing` and `rejected` entries
- `AC_FEAT_ART_001_05` — Given an accepted file finishes ingestion, When processing completes, Then its `ingest_status` becomes `Ingested` with `detect_lang`, `sections`, and `chunks_embedded` populated
- `AC_FEAT_ART_001_06` — Given a file fails during ingestion (e.g. unreadable content), When that failure occurs, Then only that file's `ingest_status` becomes `Failed` with an error message; other files in the batch are unaffected and the original file remains available on storage

**Business Rules**

- `BR_FEAT_ART_001_01` — A caller only sees artifacts belonging to a project they are a member of (or any project, if Admin)
- `BR_FEAT_ART_001_02` — The raw storage URL is never returned directly; downloads use a short-lived (15-minute) presigned URL generated on demand
- `BR_FEAT_ART_001_03` — Maximum 10 files per upload request; allowed formats are `.docx`, `.pdf`, `.xlsx`, `.txt`, `.md`; maximum 50MB per file
- `BR_FEAT_ART_001_04` — Each file in a batch is validated and processed independently — one invalid or failed file never blocks or fails the others in the same request
- `BR_FEAT_ART_001_05` — Upload/ingest never invokes the generative LLM pipeline — this step only embeds content into the vector store; no generation token cost is incurred here
- `BR_FEAT_ART_001_06` — The vector-store namespace is strictly scoped to `project_id`; ingestion never reads or writes across project boundaries
- `BR_FEAT_ART_001_07` — Multiple uploads (same request or repeated over time) into the same project accumulate into the same namespace
- `BR_FEAT_ART_001_08` — Duplicate file names, including within the same batch, are permitted — artifacts are distinguished by `id`, not by name
- `BR_FEAT_ART_001_09` — Deleting an ingested artifact (out of scope for this document set's API surface, reserved for a future admin action) must also remove its corresponding chunks from the vector store, so the pipeline never returns stale content
- `BR_FEAT_ART_001_10` — Upload is rejected on an `Archived` project (write action), consistent with `MOD_004`'s archive-is-read-only rule; the list endpoint remains available on an `Archived` project

**API Contracts**

| Name                        | Method | Endpoint                               | Request                         | Success → data                                        | Error code → message                                                                                                         |
| --------------------------- | ------ | -------------------------------------- | ------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| List artifacts by project   | GET    | `/api/projects/{project_id}/artifacts` | query PaginationFilterDto       | `OPERATION_SUCCESS` → `ArtifactListResponse`          | `FORBIDDEN` → `PERMISSION_DENIED`                                                                                            |
| Upload artifacts to project | POST   | `/api/projects/{project_id}/artifacts` | multipart UploadArtifactRequest | `ARTIFACT_UPLOAD_ACCEPTED` → `UploadArtifactResponse` | `NO_VALID_FILE` → `VALIDATION_ERROR_MSG`; `TOO_MANY_FILES` → `VALIDATION_ERROR_MSG`; `PROJECT_ARCHIVED` → `PROJECT_ARCHIVED` |

**UI Spec**

- **Screen `SCR_ART_001` — Artifacts Tab** (web): Artifact list (reuse DataTable) with per-row ingest status, and a drag-and-drop multi-file upload zone
  - Components: data_table/`artifacts_table`, file_dropzone/`artifact_upload_zone`, status_badge/`ingest_status_badge`
  - User flow:
    1. User opens the Artifacts tab (or the ingest step of the pipeline) → Load the project's artifact list
    2. User drags 1–10 files into the upload zone → Client-side pre-check of type/size, submit batch
    3. Server accepts valid files and rejects invalid ones in the same response → Show per-file status inline
    4. Each accepted file finishes ingesting asynchronously → Update its row to `Ingested` (or `Failed`) via a live update channel
  - Field validations: `files`→`ARTIFACT_FILE`, batch→`ARTIFACT_BATCH_SIZE`

**Edge Cases**

- A file is still `Processing` → the pipeline's next stage (out of scope) requires at least one `Ingested` artifact before it may run
- Unsupported file type in the batch (e.g. an image) → that entry is `rejected` with `UNSUPPORTED_FILE_TYPE`; the rest of the batch proceeds
- File exceeds 50MB → that entry is `rejected` with `FILE_TOO_LARGE`; the rest of the batch proceeds
- Batch exceeds 10 files → the entire request is rejected with `TOO_MANY_FILES` (no partial acceptance)
- Every file in the batch is invalid → `NO_VALID_FILE`, entire request rejected
- Upload attempted on an `Archived` project → `PROJECT_ARCHIVED`

**Dependencies**

- `MOD_004` — Artifact access and upload are gated by the caller's active membership and the target project's `Active`/`Archived` status
- `MOD_006` — Membership/role for the `FORBIDDEN` check on list and upload is resolved via the Permission module (or its cache), not re-derived locally

## MOD_006 — Permission

The single source of truth for per-project authorization. Every other module's project-scoped endpoints MUST resolve the caller's role through this module (or its cache) rather than re-deriving permission logic locally. Covers the lightweight "which projects, which role" bootstrap lookup and the per-project role/permission-matrix lookup, including the static workflow lane/step shape and the per-step `can_run`/`can_save`/`can_skip` capability matrix (all master data — see the Components section). Only _running_ a step, its generated output, and its runtime status (`Locked`/`Draft`/`Saved`/`Skipped`) belong to the out-of-scope Agent/Workflow module.

**Related WBS IDs:** FEAT-EKO-009, FEAT-EKO-010

### FEAT_PERM_001 — List My Projects & Roles

Cheap, cacheable, **paginated** lookup of every project a user belongs to (any status) and their role in each, with a name filter — used by FE to build a load-more project switcher/navigation and by BE internally as the base check behind other project-scoped calls. Warmed server-side at login (`MOD_001`) and kept in sync purely by membership changes (add/remove) — project status changes do not touch this cache.

- **Priority:** must_have
- **Actors:** Admin, PM, Member
- **Related WBS IDs:** FEAT-EKO-009

**User Stories**

- `US_FEAT_PERM_001_01` — As a logged-in user, I want to know which projects I belong to and my role in each, so that the app can build my navigation and gate actions without a separate call per project.
- `US_FEAT_PERM_001_02` — As a logged-in user with many projects, I want to filter by project name and load more results as I scroll, so that the project switcher stays fast and I can find a project quickly.
- `US_FEAT_PERM_001_03` — As an **Admin**, I want to look up another user's project/role list, so that I can support or audit their access.

**Acceptance Criteria**

- `AC_FEAT_PERM_001_01` — Given no `user_id` is supplied, When queried, Then the caller's own project/role list is returned, derived from their access token
- `AC_FEAT_PERM_001_02` — Given `user_id` is supplied and differs from the caller, When queried by a non-Admin, Then the request is rejected; When queried by Admin, Then that user's project/role list is returned
- `AC_FEAT_PERM_001_03` — Given an Admin queries their own `user_id`, When processed, Then only projects the Admin is personally a member of are returned (not every project system-wide — use `MOD_004`'s project list for that)
- `AC_FEAT_PERM_001_04` — Given each returned project, When inspected, Then it includes a fixed `lanes` array (`requirement`, `planning`, `design`, `report`) that never varies by user or project
- `AC_FEAT_PERM_001_05` — Given `limit`/`offset` are omitted, When queried, Then the first page (`limit: 10`, `offset: 0`) of the caller's memberships is returned, ordered by `sortField`/`sortType` (default `DESC`), alongside `total` so FE can decide whether to show a "load more" affordance
- `AC_FEAT_PERM_001_06` — Given a `keyword`, When queried, Then only memberships whose project `name` matches are returned, with `total` reflecting the filtered count (not the caller's full membership count)
- `AC_FEAT_PERM_001_07` — Given a `keyword` that matches no project, When queried, Then `projects: []`, `total: 0` is returned — not an error
- `AC_FEAT_PERM_001_08` — Given the caller has both `Active` and `Archived` project memberships, When queried (with or without `keyword`), Then both are returned and counted in `total`, each row carrying its own `status`
- `AC_FEAT_PERM_001_09` — Given login just succeeded for a user, When their first `GET /api/permissions/my-projects` call arrives shortly after, Then it is served from the cache warmed at login (see `MOD_001` `BR_FEAT_AUTH_001_11`) rather than a cold-cache DB query

**Business Rules**

- `BR_FEAT_PERM_001_01` — This endpoint (or its cache) is the single source of truth for per-project role — no other module or FE code may infer project role by any other means
- `BR_FEAT_PERM_001_02` — `lanes` is static master data — every project shows all 4 lane names regardless of membership or role; per-step permission detail (`can_run`/`can_save`/`can_skip`) is intentionally not included here — see `FEAT_PERM_002`
- `BR_FEAT_PERM_001_03` — The response and its underlying cache include **every** project membership regardless of `status` — `Active` and `Archived` alike; each `MyProjectRoleDTO` carries its own `status` so FE can render `Archived` entries read-only. This endpoint is not itself a write-authorization gate: whether a given write actually succeeds against a project is always decided by that write endpoint's own live `project.status` check (`BR_FEAT_PRJ_002_02` in `MOD_004`), independent of what this cache says
- `BR_FEAT_PERM_001_04` — This endpoint follows the shared `PaginationFilterDto` contract like every other list endpoint in this document set (`limit`/`offset`/`sortField`/`sortType`/`keyword`/`createdAt`) — `keyword` filters on project `name`
- `BR_FEAT_PERM_001_05` — Pagination is intended for FE **load-more** (append pages, not jump-to-page); default `limit: 10`
- `BR_FEAT_PERM_001_06` — Because the result is paginated and filtered, the per-user cache (`perm:{user_id}`, see `BR_FEAT_PERM_001_08`) is keyed on the caller's **full membership set** (any status), unfiltered and unpaginated — `keyword`/`limit`/`offset` are applied in front of the cached set, not baked into the cache key, so a name search never bypasses or fragments the cache
- `BR_FEAT_PERM_001_07` — A successful login (`MOD_001`, `FEAT_AUTH_001`) eagerly warms this cache with **all** of the user's memberships, so a cold cache is only ever hit outside of login (e.g. an existing session's TTL expired)
- `BR_FEAT_PERM_001_08` — Result SHOULD be cached (key `perm:{user_id}`, TTL ~5 minutes) and MUST be invalidated immediately when the caller's own membership set changes — added to or removed from a project (see `MOD_004` `FEAT_PRJ_003`). Project `status` changes (archive/restore) do **not** invalidate this cache and are not expected to — the cache tracks _which projects you belong to_, not _whether they're currently writable_

**API Contracts**

| Name                       | Method | Endpoint                       | Request                | Success → data                             | Error code → message              |
| -------------------------- | ------ | ------------------------------ | ---------------------- | ------------------------------------------ | --------------------------------- |
| List my projects with role | GET    | `/api/permissions/my-projects` | query MyProjectsFilter | `OPERATION_SUCCESS` → `MyProjectsResponse` | `FORBIDDEN` → `PERMISSION_DENIED` |

**UI Spec**

- **Screen `SCR_PERM_001` — Project Switcher** (web): Sidebar/dropdown list of the caller's projects with a name search box and infinite-scroll load-more
  - Components: search_input/`project_switcher_search`, list/`project_switcher_list`, button/`load_more_button`
  - User flow:
    1. User opens the project switcher → Load the first page (`limit: 10`, `offset: 0`)
    2. User types a project name → Debounce, re-query with `keyword`, reset to `offset: 0`
    3. User scrolls to the bottom (or clicks "Load more") → Re-query with `offset` advanced by the current `limit`, append results
  - Field validations: `keyword`→`TEXT_SHORT`

**Edge Cases**

- Admin queries their own `user_id` → returns only the Admin's own memberships, not a global project list
- A membership was just revoked but the ~5-minute cache has not expired → accepted as a bounded staleness window, unless the change actively invalidates the cache (see `BR_FEAT_PERM_001_08`)
- `keyword` matches no project → `projects: []`, `total: 0`, not an error
- `offset` beyond `total` (e.g. a membership was removed between page loads) → `projects: []` for that page, `total` reflects the current count; FE stops offering "load more"
- A project the caller belongs to is archived or restored → since status changes don't invalidate this cache, its `status` field here can lag the live value by up to the ~5-minute TTL; this is display-only staleness — every write endpoint still enforces the live `project.status` (`PROJECT_ARCHIVED`) regardless of what this cache currently shows

**Dependencies**

- `MOD_001` — A successful login warms this feature's cache (`perm:{user_id}`) as a performance optimization; this module remains the source of truth the client actually queries for project/role data
- `MOD_004` — Membership changes (add to or remove from a project) are the only trigger that must invalidate this feature's cache entries; project status changes intentionally do not

### FEAT_PERM_002 — Project Permission Lookup

Per-project role check plus the caller's full per-step permission matrix (all 4 lanes, every step, `can_run`/`can_save`/`can_skip`) for that project's pipeline — used when a user opens a specific project.

- **Priority:** must_have
- **Actors:** Admin, PM, Member
- **Related WBS IDs:** FEAT-EKO-010

**User Stories**

- `US_FEAT_PERM_002_01` — As a project member, I want a single call that confirms my role in this specific project and points me at what I can/can't do in its pipeline, so that the FE can render the right screen without guessing.

**Acceptance Criteria**

- `AC_FEAT_PERM_002_01` — Given the caller is a member of the project (per `FEAT_PERM_001`), When queried, Then their `role` and the full `agent_lanes` matrix (all 4 lanes, every step, per-step `can_run`/`can_save`/`can_skip`) are returned
- `AC_FEAT_PERM_002_02` — Given the caller is not a member of the project, When queried, Then the request is rejected without revealing anything about the project's pipeline
- `AC_FEAT_PERM_002_03` — Given the caller's `role` is `Member`, When the matrix is returned, Then `can_save` is `false` on every step and `can_skip` is `false` on every step (including `nfr`/`risk`)
- `AC_FEAT_PERM_002_04` — Given the caller's `role` is `PM` or the caller is Admin, When the matrix is returned, Then `can_save` is `true` on every step, and `can_skip` is `true` only on `nfr`/`risk`
- `AC_FEAT_PERM_002_05` — Given the `planning` lane in v1, When returned, Then it contains exactly 2 steps (`info`, `wbs`) — `jira` is never present

**Business Rules**

- `BR_FEAT_PERM_002_01` — Access to this endpoint requires an active membership row for the target `project_id`, regardless of that project's `status` — a member of an `Archived` project can still call this to check their own role (e.g. before restoring it via `MOD_004`), consistent with `FEAT_PERM_001` also including `Archived` memberships
- `BR_FEAT_PERM_002_02` — The lane/step shape (names, order, which steps are optional) is fixed master data — see the Workflow Lanes & Steps table in the Components section — identical for every project and never depends on pipeline execution history; only `can_run`/`can_save`/`can_skip` are computed per request from the caller's `role`
- `BR_FEAT_PERM_002_03` — `can_run` is always `true` for any project member (Admin, PM, Member); `can_save` is `true` only for Admin/PM; `can_skip` is `true` only for Admin/PM **and** only on the two optional steps (`nfr`, `risk`) — every other step's `can_skip` is `false`
- `BR_FEAT_PERM_002_04` — This response is explicitly **stateless with respect to pipeline progress** — it does not say whether a step has actually been run, is a draft, or is `Saved`/`Skipped`; that runtime status is `AG1`'s responsibility in the out-of-scope Agent/Workflow module, which layers `status`/`lock_reason`/`has_draft` on top of this same static matrix
- `BR_FEAT_PERM_002_05` — Result SHOULD be cached (key `perm:{user_id}:{project_id}`, TTL ~5 minutes) and MUST be invalidated immediately on membership change, same as `FEAT_PERM_001`

**API Contracts**

| Name                    | Method | Endpoint                                        | Request | Success → data                                    | Error code → message              |
| ----------------------- | ------ | ----------------------------------------------- | ------- | ------------------------------------------------- | --------------------------------- |
| Get project permissions | GET    | `/api/permissions/projects/{project_id}/agents` | —       | `OPERATION_SUCCESS` → `ProjectPermissionResponse` | `FORBIDDEN` → `PERMISSION_DENIED` |

**Edge Cases**

- Caller is not a member of the target project → `FORBIDDEN`; the response must not leak whether the project exists or what its pipeline contains
- Project has no project-specific role overrides configured → the (out-of-scope) Agent/Workflow module falls back to its own global default permissions; this feature is unaffected either way

**Dependencies**

- `MOD_004` — Membership is the precondition for a non-`FORBIDDEN` response; membership changes must invalidate this feature's cache entries

## Non-Functional Requirements

Scoped to the Auth, Profile, User Management, Project Management, Permission and Artifact modules. NFRs specific to the LLM/Dify pipeline (token/cost management, generation retry, Dify portability, etc.) belong to the out-of-scope Agent/Workflow module and are not repeated here.

### Performance

- Non-LLM API endpoints respond in < 500ms at the 95th percentile
- Artifact upload/ingest is processed asynchronously per file; the upload request itself never blocks on ingestion
- Permission lookups (`MOD_006`) are cache-backed (Redis, ~5-minute TTL) so authorization checks do not hit the database on every project-scoped request

### Security

- Passwords are hashed with bcrypt/argon2; the platform never stores or returns plaintext passwords
- Access tokens are short-lived JWTs (15 minutes); refresh tokens are long-lived (7 days), persisted server-side, and rotate on every use — reuse of a rotated (already-revoked) refresh token revokes the user's entire token set
- Password-reset tokens are random (32 bytes), stored hashed, single-use, and expire after 30 minutes
- Login is protected against brute force: 5 consecutive failures locks the account for 15 minutes, tracked in Redis keyed by email
- Forgot-password is rate-limited (3 requests/email/hour) and never reveals whether an email exists in the system (identical response either way)
- No response from any in-scope endpoint ever includes `password_hash` or raw refresh tokens
- RBAC is enforced server-side on every project-scoped endpoint via the Permission module (`MOD_006`); FE hiding a button is never a substitute for a BE check
- Data isolation per project is mandatory: a non-Admin user never sees a project, member list, or artifact belonging to a project they are not a member of, and the artifact vector-store namespace is strictly scoped to `project_id`
- Raw artifact storage locations are never exposed directly; downloads use short-lived (15-minute) presigned URLs

### Scalability

- API is stateless (session state lives in the JWT/refresh-token store), enabling horizontal scaling
- Redis backs rate-limit counters, login-lockout counters, the permission cache, and short-lived per-record update locks — all designed to be safely shared across API instances
- List endpoints (users, projects, artifacts, available-users) are paginated via the shared `PaginationFilterDto` (`limit`/`offset`, default `limit: 10`, `offset: 0`) and must not return unbounded result sets

### Usability

- Responsive web UI (desktop-first per current source material; no mobile-specific layout defined in scope)
- Consistent empty/loading/error states across all list screens (empty search results return `items: []`/`total: 0`, never a 404)
- Generic, non-leaking error messages for authentication failures (login, forgot-password) to avoid account/email enumeration

### Reliability

- Refresh-token rotation with theft detection (reuse of a revoked token triggers a full token revocation for that user) prevents silent session hijacking
- Membership/permission cache invalidation is immediate on membership change (add/remove member), not left to passively expire on the ~5-minute TTL
- Per-file artifact upload isolation: one file's validation failure or ingestion failure never aborts or corrupts sibling files in the same batch
- Project creation is transactional across its side effects: if RAG-namespace provisioning fails, the entire project creation is rolled back rather than leaving a project without a namespace
- System-wide invariant: at least one active Admin and, per active project, at least one active PM must always exist; both are enforced at the API layer (`LAST_ADMIN_REQUIRED`, `LAST_PM_REQUIRED`)
- Concurrent writes to the same record are serialized with a short-lived Redis cache lock (`lock:{entity}:{id}`) rather than an optimistic-lock/version field — the second writer waits for the lock and then applies against the latest state; a stuck lock times out to `LOCK_TIMEOUT` instead of blocking indefinitely. This pattern covers `MOD_003`'s user skill-tags/`is_admin` PUT (`lock:user:{user_id}`) and `MOD_004`'s status update, display-info update, add-member and remove-member writes (all sharing one `lock:project:{project_id}` per project, since they can race with each other, not just with themselves) — the project lock is also what makes the `LAST_PM_REQUIRED` and `ALREADY_MEMBER` invariant checks race-safe under concurrent membership writes

## Assumptions

1. Primary database is PostgreSQL; Redis is used for cache, rate-limit counters, login-lockout counters, and per-record update locks
2. Object storage (S3-compatible) holds uploaded artifact files; a vector store holds their embedded chunks, namespaced per project
3. There is no public self-registration — every account is created by an Admin and activated via an emailed invite/reset link
4. A project has exactly two possible member roles in MVP: `PM` and `Member`; there is no third project-level role and no per-user multi-role-per-project
5. There is no dedicated "change member role" endpoint — a role change is modeled as remove-then-re-add
6. Deleting an artifact (and its vector-store chunks) is a real requirement but has no dedicated API defined in the current source material for this document set — treated as a future admin action
7. Static/marketing pages, SSO/OAuth, and multi-tenant/organization hierarchy are explicitly out of scope for MVP

## Open Questions

1. Is there a maximum project count per Admin/PM, or any project-count-based pagination/performance ceiling planned?
2. Is there a retention/cleanup policy for soft-removed project memberships, or are they kept indefinitely for audit purposes?
3. Should the Permission module's cache invalidation (`MOD_006`) also fire on Admin-flag changes (`FEAT_USR_002`), given `is_admin` affects the `global_role_permissions` half of effective permission, not just project membership?
4. Is a dedicated artifact-delete endpoint (with matching vector-store chunk cleanup) planned for a near-term phase, or deferred indefinitely?

**Resolved:**

- ~~Should `GET /api/users` and `GET /api/projects` support field-level sort direction?~~ — Yes, and it's carried by the shared pagination contract, not a bespoke param: `PaginationFilterDto` has `sortField` (any sortable column) + `sortType` (`ASC`/`DESC`, default `DESC`), so every list endpoint in this document set gets sort direction for free.
- ~~What is the intended behavior if two Admins concurrently update the same user's `skill_tags`/`is_admin`?~~ — A short-lived Redis cache lock (`lock:user:{user_id}`) serializes the writes instead of an optimistic-lock/version field; see `BR_FEAT_USR_002_07` in `MOD_003` and the Reliability section above.
- ~~Should the per-record cache lock (`FEAT_USR_002`) be extended to `MOD_004`'s add/remove-member and status/display-info writes?~~ — Yes. All four write endpoints on a project (status update, display-info update, add member, remove member) now share one `lock:project:{project_id}` lock, serializing them against each other — see `BR_FEAT_PRJ_002_06` and `BR_FEAT_PRJ_003_11` in `MOD_004`. This also closes a correctness gap, not just a style-consistency one: without the lock, two concurrent remove-member requests for two different PMs could each pass the `LAST_PM_REQUIRED` check against a stale membership count and leave the project with zero active PMs.
