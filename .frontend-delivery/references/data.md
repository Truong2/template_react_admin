# API, server state and client state

## API boundary

- Use one configured API client and the repository's error normalization.
- Define typed request/response contracts and validate or narrow untrusted data at the boundary.
- Map backend DTOs before UI use when domain naming or shape differs.
- Components use the project service/query layer instead of ad hoc transport calls.
- Distinguish transport, business, field-validation, authentication and permission errors.

## TanStack Query/server state

- Query keys are serializable, stable and include every variable that changes data identity.
- Treat default stale/refetch/retry behavior as an explicit UX decision for sensitive flows.
- Every mutation defines targeted invalidation, cache update or refetch behavior.
- Do not invalidate the whole cache when a narrower key is correct.
- Do not copy remote cache into Zustand/local state unless it is an editable draft or separate workflow state.

## State ownership

- Local React state: transient component interaction.
- URL state: shareable navigation, pagination, filters and sorting.
- Server-state layer: remote cache and request lifecycle.
- Zustand/global state: genuinely cross-tree client workflow state.
- Keep one owner for each unique value; avoid duplicated and contradictory state.
- Use narrow Zustand selectors and split oversized stores by feature/slice.

## UX states

Treat initial loading, background refetch, empty, error, stale data, permission denied and mutation submission as distinct when the feature exposes them. Prevent accidental double submit.
