# MR-SRS — EkoFrame Platform

- **Version:** v1
- **Source:** `SRS_EkoFrame_v1.0.md` (authoritative BE spec per `EkoFrame-FE-BE-Integration-Matrix.md`)
- **Domain:** ai-requirement-analysis-platform

EkoFrame is an AI-assisted requirement analysis platform. Users authenticate, are organized into projects with a per-project role (PM or Member), upload requirement-document artifacts into a project, and run an AI pipeline (out of scope for this document set) against those artifacts. This document set covers the **Auth, Profile, User Management, Project Management, Permission and Artifact (requirement-document input)** modules only.

**Scope:** 6 modules · 10 features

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
