# Architecture and refactoring

Apply project conventions before this baseline. Cite rule IDs from `frontend-engineering.md` in the quality contract.

## Boundaries

- Organize code by the repository's existing feature/domain boundary.
- Keep feature-specific code colocated. Shared must be truly reusable and independent from business features.
- Preserve a predictable dependency direction; compose separate features at the app/page layer.
- Avoid new cross-feature imports, circular dependencies, unresolved imports and production imports from test-only modules.
- Prefer direct imports unless the repository has a safe, proven barrel policy.

## Components

- Extract components by responsibility and independent behavior, not arbitrary line limits.
- Prefer composition over components with many unrelated flags and props.
- Reuse existing wrappers/tokens before creating a second abstraction.
- Abstract only after stable repetition or an explicit platform requirement.

## React and Next.js

- Keep render pure and Hooks top-level.
- Do not use Effects for derived render data or user-triggered logic.
- Keep Server Components as the default and `use client` at the smallest interactive boundary.
- Keep server-only modules, credentials and environment access out of the client graph.
- Do not use memoization as a correctness fix.

## Refactoring

Record baseline behavior. Preserve public contracts unless acceptance changes them. Separate mechanical movement/renaming from behavior changes when practical. Do not mix unrelated cleanup into a feature diff.

## Build and configuration

Changes to routing foundations, dependencies, shared design-system contracts, caching policy or build configuration require explicit impact, rollback and stronger verification.
