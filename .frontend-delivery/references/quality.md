# Quality and review

Review in this order:

1. Correctness against acceptance, edge cases and user-visible states.
2. Data flow, race conditions, stale state, Effects and error handling.
3. Permission/security and sensitive data.
4. Regression against existing behavior and public contracts.
5. Project pattern compliance, dependency direction and reuse decisions.
6. Maintainability: focused responsibilities, type safety, duplication and abstraction quality.
7. Performance, accessibility and responsive UX.
8. Test coverage proportional to risk.

Every finding must cite:

- severity and facet;
- file/range;
- violated project rule, canonical pattern or baseline rule ID;
- concrete impact;
- smallest maintainable correction;
- affected acceptance/checklist item and evidence.

Do not report personal style preferences that have no project or baseline rule. Review the diff first and open only dependencies needed to prove a finding. Do not pass a stale review hash. Lint/build/test evidence is necessary but does not prove acceptance or maintainability by itself.
