---
name: verify
description: >-
  Verify Momentum changes end-to-end by running static/unit checks, launching
  the real web app, and exercising affected user flows and edge cases in a
  browser. Use before shipping any change to UI, domain logic, storage/Supabase
  behavior, or build configuration (skip for docs-only edits).
---

# Verify Momentum End-to-End

Never declare a behavior or UI change done based only on static analysis or unit
mocks. Run the real application and actively try to break your change.

## Step 1: Static & Automated Verification Gate

Run the fast verification checks first and fix every error before launching the UI:

```bash
npm run typecheck && npm run lint && npm test
```

- When modifying storage, mappers, or Supabase RPC integration, also run:
  `npm run test:integration`
- When modifying build config, CSS, Tailwind, or bundle-heavy imports, also run:
  `npm run build`

## Step 2: Live App & Browser Verification

1. Ensure the local dev server is running on `http://127.0.0.1:5173/` (start via
   `npm run dev -- --host 127.0.0.1` as a background daemon if not already running;
   stop it afterwards with `./stop_momentum.command` if you started it solely for
   verification).
2. Open `http://127.0.0.1:5173/` in the browser (in Antigravity, delegate to the
   `browser` subagent; in Codex, use your browser/Playwright tool if available).
3. Exercise the affected user journey and try to break it with edge cases:
   - **Zero runtime errors**: Check console errors, uncaught exceptions, React
     hydration/key warnings, and failed network requests.
   - **Core flows relevant to your change**:
     - Dashboard & Chain Editor: create/edit `unit` and `group` chains, verify
       validation and state persistence across page reload.
     - FocusMode: start a session, pause/resume, trigger exception rules, and
       complete or cancel cleanly.
     - RSIP / Daily Check-in / Betting / Recycle Bin: verify state transitions
       and toast notifications.
   - **Breakage checks**: empty/extreme inputs, rapid double-clicks, pressing
     `Escape` mid-modal, refreshing mid-flow, and resizing between desktop and
     mobile viewports.

## Step 3: Verification Report

Before finishing or running `npm run ship`, state concisely:

1. Exact commands run and their pass/fail status.
2. Live user flows and edge cases tested in the browser (or clearly state if a
   flow could not be tested due to auth/environment limits).
3. Any issues discovered and fixed during verification.
