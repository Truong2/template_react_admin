# TypeScript rules

- Preserve project strictness; do not weaken `tsconfig` to make a task pass.
- Avoid new `any`, unsafe return/assignment/argument flows, unexplained `@ts-ignore` and unnecessary assertions.
- Use `unknown` at external boundaries and narrow or validate before domain use.
- Keep transport DTOs separate from domain/UI types when contracts differ.
- Prefer discriminated unions for state with mutually exclusive variants instead of contradictory booleans.
- Keep public component, hook and service APIs focused and explicit.
- Use the repository naming, import alias and export conventions consistently.

For mature TypeScript repositories, prefer `typescript-eslint` recommended type-checked rules. Adopt strict/stylistic type-checked profiles only when team maturity and lint performance support them.
