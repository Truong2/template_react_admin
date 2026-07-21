# MR-SRS — EkoFrame Platform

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
