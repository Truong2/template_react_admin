# Frontend engineering baseline

Use these rules only after applying the precedence below. Rule IDs are stable so Plan can cite them in a checklist quality contract.

## Rule precedence

1. Current task acceptance, API, design and explicit human decisions.
2. `docs/frontend-context/engineering.md` project conventions.
3. Proven local patterns from canonical source references.
4. Official framework/library behavior.
5. This baseline when the repository has no clear convention.

Never replace a consistent project pattern merely because another architecture is fashionable. Record conflicts instead of silently mixing patterns.

## Architecture and dependencies

- `ARCH-01` Organize new code in the repository's existing feature/domain boundary. Colocate feature-only components, hooks, API declarations, types and tests.
- `ARCH-02` Put code in shared only after reuse is proven or explicitly required. Shared code must not import business features.
- `ARCH-03` Preserve the repository dependency direction. A safe fallback is `shared -> feature/domain -> app/routes`; lower layers must not import higher layers.
- `ARCH-04` Do not introduce cross-feature imports when composition can happen at the app/page layer.
- `ARCH-05` Prefer direct imports unless the project has a proven barrel-export policy. Do not add barrels that create cycles or harm tree shaking.
- `ARCH-06` Keep transport, domain mapping and UI responsibilities separated when the project already has these boundaries.
- `ARCH-07` Separate mechanical refactoring from behavior changes when practical. Preserve public contracts unless acceptance requires a change.

## Components and React

- `REACT-01` Keep components and Hooks pure: no render-time side effects, mutation of props/state, or order-dependent rendering.
- `REACT-02` Call Hooks only at the top level of React components or custom Hooks.
- `REACT-03` Keep state local by default and define one owner for each unique state value.
- `REACT-04` Avoid redundant, duplicated, contradictory or deeply nested state. Derive render values instead of synchronizing copies.
- `REACT-05` Use Effects only to synchronize with external systems. Put user-triggered logic in event handlers and pure derivations in render.
- `REACT-06` Extract a custom Hook for a concrete stateful use case, not as a generic lifecycle wrapper such as `useMount`.
- `REACT-07` Extract a UI unit when a component contains independent responsibilities; do not split components only to satisfy arbitrary line counts.
- `REACT-08` Avoid premature memoization. Use `memo`, `useMemo` and `useCallback` only for measured or structurally necessary optimization.
- `REACT-09` Limit broad prop surfaces. Prefer composition, slots or focused child components when props represent multiple responsibilities.

## Next.js

- `NEXT-01` Keep Server Components as the default in App Router projects. Add `use client` only at the smallest interactive boundary.
- `NEXT-02` Do not import server-only data, secrets or environment access into the client graph. Use `server-only` or equivalent boundaries when useful.
- `NEXT-03` Fetch server data in Server Components when appropriate; do not call internal Route Handlers from Server Components just to reach the same backend.
- `NEXT-04` Use framework routing, metadata, image, font, error and loading conventions already present in the project.
- `NEXT-05` Treat dynamic rendering, caching and invalidation choices as explicit architecture decisions, not accidental consequences.

## API and server state

- `DATA-01` Use one configured API client and the project's error normalization. UI components must not create ad hoc transport clients.
- `DATA-02` Define typed request/response contracts and map backend DTOs at a boundary when UI/domain shape differs.
- `DATA-03` Keep query keys serializable, stable and complete: every variable used by a query function that changes data identity belongs in the key.
- `DATA-04` Define mutation cache behavior explicitly: targeted invalidation, cache update or refetch. Avoid invalidating unrelated data.
- `DATA-05` Do not copy server cache into Zustand or local state unless the task needs an editable draft or a separate workflow state.
- `DATA-06` Treat loading, background refetch, empty, error, permission and stale-data states as distinct when the UX requires them.

## Client, URL and form state

- `STATE-01` Use local React state for transient component state, URL state for shareable navigation/filter state, server-state tooling for remote data, and global stores only for genuinely cross-tree client state.
- `STATE-02` Subscribe to the narrowest Zustand selector. Split oversized stores by feature/slice and keep actions close to their state.
- `FORM-01` Use one form-state owner. Do not synchronize React Hook Form and another form store bidirectionally without an explicit adapter.
- `FORM-02` Prefer native registration for native inputs and `Controller`/project adapters for controlled third-party inputs.
- `FORM-03` Define defaults, schema validation, server field errors and submit mapping before implementation. Do not use `undefined` as a controlled cleared value when the library forbids it.
- `FORM-04` Normalize dates, numbers, empty strings, nullable values and UI-only fields at the submit boundary.
- `FORM-05` Preserve user input on failure, prevent double submit and expose actionable field/form errors.

## TypeScript and maintainability

- `TS-01` Preserve strict type safety. Avoid new `any`, unexplained `@ts-ignore`, unsafe assertions and unvalidated external data.
- `TS-02` Prefer `unknown` plus narrowing at external boundaries. Keep domain types distinct from transport types when their contracts differ.
- `TS-03` Use the repository naming, import alias and export conventions consistently. Do not create a second convention inside one feature.
- `TS-04` Prefer explicit, focused APIs over highly generic configuration objects. Abstract after stable repetition, not before it.
- `TS-05` Remove dead branches, stale comments and duplicated logic introduced by the change; do not perform unrelated cleanup.

## UI and accessibility

- `UI-01` Reuse the project design system and tokens before creating new primitives. Wrap third-party components only when the project already uses wrappers or a stable adaptation is required.
- `UI-02` Define loading, empty, error, success, disabled, submitting and permission-denied states that apply to the feature.
- `A11Y-01` Prefer semantic HTML and native controls before ARIA. Every interactive control needs an accessible name.
- `A11Y-02` Keep all interactions keyboard operable with visible, predictable focus. Follow established ARIA widget keyboard patterns for custom composites.
- `A11Y-03` Use visible labels when possible; do not rely on placeholder, color or icon shape as the only communication channel.
- `A11Y-04` Manage focus for dialogs, drawers and route/action results when the user would otherwise lose context.

## Testing and gates

- `TEST-01` Test observable behavior, not internal component state or implementation details.
- `TEST-02` Use unit tests for pure logic, component/integration tests for feature behavior and E2E for critical cross-boundary flows.
- `TEST-03` Prefer semantic queries such as role and accessible name. Tests should fail when the user-visible contract breaks, not after harmless refactoring.
- `GATE-01` Run typecheck and lint when available. Prefer type-aware TypeScript linting for mature TypeScript projects.
- `GATE-02` Configure architecture gates for dependency direction, cycles, unresolved imports and production-to-test imports when the project size justifies them.
- `GATE-03` A passing lint/build/test command is necessary evidence, not proof that acceptance and maintainability are correct.

## Plan obligations

For every Build item, compile:

- at least one project source pattern or explicit `baseline:<RULE-ID>` fallback;
- reuse targets or an explicit reason no reusable target exists;
- architecture rules and forbidden changes;
- observable quality criteria;
- deterministic checks that can prove part of the contract.
