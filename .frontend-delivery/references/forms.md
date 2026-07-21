# Forms and validation

- Define field model, defaults, client schema, server field errors and payload mapping before code.
- Use one form-state owner. Do not synchronize React Hook Form and another form store bidirectionally without an explicit adapter.
- Prefer native `register` for native inputs; use `Controller` or the project adapter for controlled Ant Design/third-party inputs.
- Provide stable `defaultValues`; do not use unsupported `undefined` cleared values for controlled fields.
- Subscribe to the narrowest form state needed; avoid broad context reads when field-level subscription is available.
- Do not nest FormProviders unless the project has an explicit supported pattern.
- Separate create/edit defaults and reset intentionally when the edited record changes.
- Normalize dates, numbers, empty strings, nullable values and UI-only fields at submit.
- Preserve input after failure, prevent double submit, expose actionable errors and focus the first invalid field when appropriate.
- Keep validation in the schema/domain boundary rather than duplicating it in JSX.
