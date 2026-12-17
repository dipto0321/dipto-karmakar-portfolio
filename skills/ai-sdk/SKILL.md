---
name: ai-sdk
description: "Review AI SDK compatibility only when explicitly requested. No live inference."
---

> Local adaptation. Follow repository AGENTS.md first. Use only relevant local references. No external integrations, telemetry, installs or automatic actions.

# AI SDK compatibility review

## Critical: Do Not Trust Your Own Memory

Whatever you remember about the AI SDK is likely outdated. The SDK changes frequently across versions - APIs are renamed, removed, and added. Your training data almost certainly contains obsolete APIs, deprecated patterns, and model IDs that no longer exist. UI hooks like `useChat` are among the most frequently changed APIs, so be especially careful with client code.

**Never write AI SDK code from memory.** Always verify every API, option, and pattern against the documentation and source code for the version that is actually installed in the project.


1. Inspect package.json and the lockfile first. If ai is absent, report that runtime compatibility is unverified and stop before installation.

2. Read and grep the bundled docs at `node_modules/ai/docs/` (or `<package>/node_modules/ai/docs/`) and the source at `node_modules/ai/src/`.
3. Provider and framework packages bundle their own docs at `node_modules/@ai-sdk/<name>/docs/` (or `<package>/node_modules/@ai-sdk/<name>/docs/`).

Use synthetic mocks only. Verify server-only secrets, consent, bounded usage, schema validation, injection resistance and a non-AI fallback. Keep gateways, provider calls and tracing disabled.
