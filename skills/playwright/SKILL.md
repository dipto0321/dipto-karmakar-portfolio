---
name: playwright
description: "Test local browser flows and debug failures using the installed Playwright runner."
---

> Local adaptation. Follow repository AGENTS.md first. Use only relevant local references. No external integrations, telemetry, installs or automatic actions.

# Playwright

Use the existing @playwright/test and pnpm test:e2e with an isolated local build and synthetic fixtures. Intercept writes and providers before navigation. Never use personal browser state. Keep traces local and free of secrets.

## Core workflow

1. Open the page.
2. Snapshot to get stable element refs.
3. Interact using refs from the latest snapshot.
4. Re-snapshot after navigation or significant DOM changes.
5. Capture artifacts (screenshot, pdf, traces) when useful.

## When to snapshot again

Snapshot again after:

- navigation
- clicking elements that change the UI substantially
- opening/closing modals or menus
- tab switches

Refs can go stale. When a command fails due to a missing ref, snapshot again.


Use role and label locators, retrying assertions and observable waits. For forms verify keyboard operation, validation, retry and fallback. Inspect failed traces locally and repeat the focused test before the full suite.
