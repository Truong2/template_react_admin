# MR-SRS — EkoFrame Platform

## MOD_006 — Permission

The single source of truth for per-project authorization. Every other module's project-scoped endpoints MUST resolve the caller's role through this module (or its cache) rather than re-deriving permission logic locally. Covers the lightweight "which projects, which role" bootstrap lookup and the per-project role/permission-matrix lookup, including the static workflow lane/step shape and the per-step `can_run`/`can_save`/`can_skip` capability matrix (all master data — see `mr-srs-components.md`). Only _running_ a step, its generated output, and its runtime status (`Locked`/`Draft`/`Saved`/`Skipped`) belong to the out-of-scope Agent/Workflow module.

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
- `BR_FEAT_PERM_002_02` — The lane/step shape (names, order, which steps are optional) is fixed master data — see the Workflow Lanes & Steps table in `mr-srs-components.md` — identical for every project and never depends on pipeline execution history; only `can_run`/`can_save`/`can_skip` are computed per request from the caller's `role`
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
