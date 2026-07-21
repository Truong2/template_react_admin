# Testing and evidence

## Test level

- Unit: pure functions, mappers, schemas and isolated complex logic.
- Component/integration: forms, query states, permission rendering and user interaction.
- E2E: critical flows crossing routes, services or security boundaries.

Prefer integration coverage for feature behavior. Test what users can observe rather than component instances, internal state or implementation details. Prefer semantic queries such as role and accessible name; use test IDs only when no semantic query is reasonable.

Cover the happy path, meaningful error/permission paths and the direct regression for a bug. A state-management or internal refactor should not require rewriting tests when behavior is unchanged.

## Deterministic gates

Use actual project commands. When available, include type-aware linting and architecture/dependency checks for cycles, forbidden imports and unresolved modules. Missing commands are blocked/not-executed, never passed.

## Evidence

Record command, exit code, duration, output hash, HEAD, change-set hash and config hash. Keep full logs primarily for failures. Any dependent code/config change invalidates previous evidence.
