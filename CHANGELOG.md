# Changelog

All notable user-facing changes to Momentum are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions use [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Added per-session duration override (`15–50` minutes) and a per-session
  "No timer" (durationless) toggle to the start-task confirmation dialog,
  without mutating the chain's default duration.
- Tightened custom task duration bounds in the chain editor from `1–300`
  minutes to `15–50` minutes while keeping the durationless mode toggle.
- Decoupled the start-task confirmation dialog's session focus goal from
  remaining pending daily plan units of the same chain, so customizing a
  round's focus note only applies to that unit and session.
- Completed migration from Netlify to Cloudflare Pages by removing legacy
  Netlify configuration (`netlify.toml`, `deploy.ps1`, `.netlify` gitignore),
  Netlify preview fallback checks, and updating deployment guides and READMEs.
- Added Cloudflare Pages production and preview deployment support (automatic
  staging detection via `CF_PAGES` / `CF_PAGES_BRANCH` and `*.pages.dev` preview
  subdomains, PWA kill-switch on previews, and updated staging banner copy).
- Fixed Focus Mode session note box overlapping with the countdown timer ring by
  reserving the ring's height in `FocusTimerPanel` and tightening vertical
  spacing in `FocusSessionHeader` and `FocusModeView`.
- Upgraded global booking countdown with multi-stage Web Audio sound alerts
  (start chime with gesture unlock, 1-minute warning, repeating 30-second grace
  alarm, and failure tone), browser tab title countdown sync, mute/test controls
  in both the booking modal and banner, persistent missed-booking settlement
  banner (with optional failure reason and quick start), chain failure stat
  updates, and recent booking history tracking.
- Fixed-duration sessions are now settled by Supabase 30 minutes after their
  planned end, so auto-completion still runs while every client is closed.
- Account preferences and cross-device refresh now use Supabase Realtime; pet
  progress remains device-local.
- Fixed-duration sessions now auto-complete after a 30-minute grace period,
  capping both their completion timestamp and recorded actual duration even
  when the app resumes after the deadline.
- The completed-task timeline can browse any calendar date and now shows
  completion descriptions and notes for each timed task.
- Active timer sessions can return from Focus Mode to the workspace without
  stopping; a persistent timer bar provides the current task, countdown or
  elapsed time, and pause/resume controls on other pages.
- Completion records can be edited from chain history, including their
  description and notes.
- RSIP nodes can be edited directly from the tree, with layout and connector
  updates reflected immediately.
- RSIP policy groups can now be renamed and organized into a visual parent-child
  hierarchy, while node branches preserve a single shared group membership.
- Focus Mode exposes the related completion and timer controls consistently
  across its views and dialogs.
- Added shared Codex/Antigravity agent skills (`momentum-dev`, `verify`), Auto
  Mode lifecycle hooks (`.agents/hooks.json`), and relative local dev-server
  commands in `.codex/environments/environment.toml`.
- Daily Check-in now requires confirming at least one planned unit in Today's
  Plan before check-in completes, and replaces legacy point/streak cards with a
  16-week focus duration heatmap (linked to the completed timeline), weekly
  rhythm summary metrics, and an editable weekly focus goal bar.
- Today's Plan now displays each task chain's configured duration (e.g.
  `50min`) and supports an optional per-unit daily note independent of the
  chain's long-term description.
- Added Netlify Staging/Preview isolation (`netlify.toml` deploy contexts,
  `VITE_APP_ENV`, and a top Staging banner + `[TEST]` title prefix).
- Fixed early-completed fixed-duration sessions to record actual elapsed focus
  minutes instead of the full planned duration, simplified the check-in panel
  title to Focus Overview, and unified multi-unit daily plan notes into a
  single input per task.
- Updated session auto-completion limits to planned duration + 15 minutes for
  fixed-duration tasks and 2 hours for durationless tasks (aligned across
  client and Supabase cloud settlement via migration
  `20261226000000_update_auto_completion_limits.sql`), with a Focus Mode
  grace-period hint.
- Added a "Complete & Next" button and `Cmd/Ctrl + Shift + Enter` shortcut in
  the task completion dialog to seamlessly start another round of the same task
  without leaving Focus Mode.
- Fixed a browser freeze when clicking Early Completion / Pause caused by
  unmemoized callbacks in `useLayoutStability` triggering an infinite
  `loadRules` re-render loop in `RuleSelectionDialog`.
- Added dedicated Staging Supabase database support (`xnrfoprxgxdkkpjjautp`),
  showing the active database ref in the Staging badge and blocking accidental
  Staging-to-Production database connections.
- Added Netlify preview hostname fallback detection (`*--*.netlify.app`) for
  staging mode and restored automatic stale Service Worker unregistration on
  staging builds.
- Added automatic Netlify `CONTEXT` (`branch-deploy` / `deploy-preview`)
  staging detection, a self-destructing `sw.js` kill-switch to evict stuck
  legacy Workbox caches on staging domains, and zero-config automatic routing
  to the dedicated Staging Supabase database.
- Disabled PWA Service Worker generation in staging builds and auto-unregistered
  stale Service Workers on staging pages so the fixed Netlify branch URL always
  reflects the latest deploy.
- Documented auto-shipping completed, verified changes directly to the active
  feature/staging branch (`AGENTS.md` and `momentum-dev` skill).
- Simplified auxiliary chains into a unified Global Booking system: removed
  per-chain auxiliary configuration from chain/group editors and per-card
  booking buttons/streaks, added a single Global Booking trigger requiring task
  and prep-duration selection (`5/10/15/30 min`), and introduced a persistent
  top countdown bar with a high-visibility 30-second grace-period alert that
  auto-fails if not started in time.
- Removed the Sacred Seat Trigger selector from the chain editor (renamed Main
  Chain Settings to Timing Settings) so creating a chain only requires basic
  info, duration, and description.
- Redesigned Dashboard visual hierarchy and palette: replaced high-contrast
  amber/emerald boxes on Today's Plan and Completed Timeline with a unified
  neutral + indigo design and refined FullCalendar event styling, compacted
  Chain Cards with quick "+ Today" actions, added automatic Goal/Periodic
  grouping, search, and universal Archive/Unarchive tabs, and removed the
  "New Group" entry from the Dashboard.
- Upgraded Dashboard ergonomics with a 3-layer eye-friendly warm-stone palette,
  larger base typography (16px task titles, 14px body/buttons/notes), a
  side-by-side Today's Plan + Completed Timeline workspace on wide screens,
  top-bar Global Booking trigger, and removal of the redundant "Today's picks"
  section.
- Unified notes into a single zero-friction lifecycle: made chain description
  optional, surfaced "Last progress" and an optional focus-goal input in the
  start confirmation dialog, added an inline editable focus goal inside Focus
  Mode that auto-prefills the single-field Task Completion dialog (removing the
  redundant secondary notes field and durationless required block), and
  highlighted concrete progress directly on the Completed Timeline.
- Replaced early-completion exception-rule adjudication with a lightweight
  threshold (`min(15 min, 50% of planned duration)`): finishing early past the
  threshold opens the completion dialog directly, while finishing earlier shows
  a brief confirmation without requiring exception rules.
- Fixed HTML entity double-escaping (`&#x2F;`, `&#x27;`, `&quot;`) in task
  completion notes with automatic decoding for legacy saved records, and fixed
  Chain Detail recent history to always sort newest-first by `completedAt`.

### Changed

- Simplified Momentum to a web-only, Supabase cloud-only architecture: removed
  the local business storage track (`localStorageAdapter` and storage-mode
  switching), the virtual pet module, and the Tauri/Rust desktop and mobile
  wrapper while keeping device-local UI preferences and the betting/check-in
  systems intact.
- Task edits now update only changed fields, preserving another device's new
  tasks and completion counters; conflicting edits fail atomically.
- History imports preserve existing records and can be retried without duplication.
- Failed cloud reads no longer appear as empty data, and failed recycle-bin
  operations never fall back to permanent deletion.
- Cloud task completion again triggers its acknowledged client notifications,
  pet rewards, and task lifecycle links without repeating effects on RPC replay.
- RSIP creation and violation archival now use the existing atomic database commands.
- Rule selection includes active global rules, no longer creates defaults on reads,
  checks duplicate names against current rules, and only confirms pauses after the session update succeeds.
- Cloud refresh loads affected data slices and shares one Realtime connection.
  Task grids support natural card heights; refreshed timers do not repeat alerts.

- Desktop and web now require the same configured Supabase project and no
  longer fall back to separate local business data when cloud loading fails.
- Starting, pausing, resuming, and finishing a session now use cloud-authoritative
  writes, and each completion is deduplicated by its session ID.
- Deleted completion history no longer reappears in the timeline through a
  stale daily-plan reference.
- The completed-task calendar keeps archived goal-task names, labels every
  entry as a completed goal or periodic task, and omits deleted tasks.
- RSIP group creation and editing remain available against databases that have
  not yet received the group-hierarchy migration; only parent-child group
  relationships require that migration.
- Daily check-in eligibility now resets at 08:00 in New York time, including
  daylight-saving transitions, instead of at the database server's UTC midnight.
- A task with an active timer cannot be deleted or have its type, timer mode,
  duration, minimum duration, or group membership changed until its session
  ends. Other task details and unrelated tasks remain editable.
- Completion-history data flows consistently through local storage, Supabase,
  import/export, and serialization.
