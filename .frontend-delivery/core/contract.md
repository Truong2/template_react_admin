# Frontend Delivery Contract

1. Use the CLI as deterministic orchestrator and source of truth.
2. Use at most one isolated LLM agent for Plan, Build, Review, or Fix; do not create nested specialist agents by default.
3. Plan may read focused raw inputs. Build, Review, Verify, Fix, and Handoff use compiled or failure-scoped data.
4. Build exactly one ready checklist item per isolated run and write only allowed paths.
5. Review an immutable snapshot with a model identity different from Build when policy requires it.
6. Run Verify and Handoff deterministically without an LLM by default.
7. Read only packet paths/ranges. Request step-scoped expansion with a concrete reason.
8. Do not edit runtime JSON to manufacture state, evidence, review, or readiness.
9. Treat missing scripts, dependencies, browser tools, and visual-diff tools as unavailable, not passed.
10. Block with evidence when authoritative inputs conflict instead of guessing business behavior.
