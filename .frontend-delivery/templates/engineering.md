# Project engineering conventions

> Keep this project-specific and concise. Explicit project rules and canonical source examples override the bundled baseline. Do not copy generic framework documentation here.

## Convention status

- Architecture style: existing-project | feature-domain | feature-sliced | custom
- Last reviewed:
- Owners:
- Canonical modules:

## Rule precedence

1. Current accepted task/API/design decisions.
2. Rules in this file.
3. Canonical local source references below.
4. Official framework behavior.
5. Bundled frontend baseline.

## Architecture and dependency direction

- Feature/domain root:
- Shared UI/utilities:
- App/route composition layer:
- Allowed dependency direction:
- Cross-feature import policy:
- Barrel export policy:
- Canonical example: `path#Symbol` or `path:start-end`

Fallback when unspecified: colocate feature-only code; keep shared independent of features; compose features at app/page level; do not introduce new cycles or cross-feature dependencies.

## Components and styling

- Reuse/wrapper policy:
- Component composition pattern:
- Styling/token source:
- Client/server component policy:
- Canonical component:

Fallback when unspecified: reuse existing design-system primitives; extract by responsibility, not arbitrary line count; keep `use client` at the smallest interactive boundary.

## Data, API and state

- API client and request layer:
- DTO/domain mapping:
- Error normalization:
- Query key factory/convention:
- Mutation invalidation policy:
- Local/client/server/URL state ownership:
- Zustand store/slice convention:
- Canonical query/mutation/store:

Fallback when unspecified: one API client; typed boundary mapping; React Query owns remote cache; Zustand only owns cross-tree client state; URL owns shareable filters/navigation.

## Forms

- Form library and wrapper:
- Validation schema location:
- Controlled component adapter:
- Server field error mapping:
- Submit normalization:
- Canonical form:

Fallback when unspecified: one form owner; native inputs use `register`; controlled third-party inputs use the project adapter/`Controller`; normalize payload at submit.

## TypeScript, naming and imports

- Type strictness policy:
- Naming:
- Import aliases:
- Export convention:
- `any`/assertion exception policy:

Fallback when unspecified: preserve strict typing; use `unknown` at external boundaries; avoid new `any`, unexplained ignores and unsafe assertions.

## Accessibility and testing

- Accessibility target:
- Component/integration test pattern:
- E2E pattern:
- Required semantic query policy:
- Canonical test:

Fallback when unspecified: semantic HTML, accessible names, keyboard operation and visible focus; test observable behavior with semantic queries.

## Deterministic quality gates

- Typecheck:
- Lint/type-aware lint:
- Architecture/dependency gate:
- Unit/component:
- Build:
- E2E:

Optional starter templates are under `.frontend-delivery/templates/` after installation.
