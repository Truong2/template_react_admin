# MR-SRS — EkoFrame Platform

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
