# UI, responsive and accessibility

## Components and layout

- Reuse the current component library, wrappers and design tokens before adding primitives.
- Keep styling ownership clear; do not create competing sources for the same property without a reason.
- Extract UI units by responsibility. Prefer composition/slots over a component with many unrelated boolean props.

## Required states

For data views, define applicable loading, background refetch, empty, error, success, stale and permission states. For actions, define disabled, submitting, success feedback, error recovery and retry.

## Responsive

Do not merely shrink desktop. Define content order, overflow, table behavior, touch targets and interaction changes at required viewports.

## Accessibility

- Prefer native semantic HTML before ARIA.
- Give every interactive control an accessible name; visible labels are preferred.
- Keep all actions keyboard operable with visible, predictable focus.
- Follow established keyboard patterns for custom composite widgets.
- Manage focus for dialogs/drawers and when an action changes context.
- Do not rely on color, placeholder or icon shape as the only signal.

## Visual verification

Compare hierarchy, spacing, typography, responsive behavior and every required state. Claim pixel-level fidelity only when design evidence and rendered comparison exist.
