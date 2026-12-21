- GOT TO 17/12/2026

I think we should swap back to a dropdown 'type' in the decoder input
type is external or internal
external source is 'add new' or existing
when changing from an existing to something else we shouldn't delete

- use proper api version in api calls
- only SD/HD resolutions are currently supported
- only integer bitrates are currently supported
- only supports ipv4
- we don't support multiple IP cards when creating outputs (yet)
- add JPEG-XS encoder tab
- add JPEG-XS decoder tab
- add ability to change LED color
- add protectedservices feature
- use a hashed id to ignore localdata when device changes
- errors relating to endpoints should show against the item in the UI, not globally
- codex integration
- Config fields advertise live validation but no validation route is mounted.
- Prevent encoder writes based on stale cached configuration from overwriting changes made in the Appear UI.
- Prevent in-flight encoder polls from overwriting newer BUG writes in the cache.
- Verify paired decoder SDI port-to-thumbnail mappings with live video.

## Review: What Is Already in Place

- The client/container structure, config panel, Appear X API client, chassis discovery, MPEG encoder UI, and controls for bitrate, color, latency, audio, and outputs exist.
- Service protection is implemented through config, API routes, and UI controls. The `add protectedservices feature` bullet is complete.
- Alarm collection/ignore configuration and status checks for chassis data, alarms, services, and config exist.
- Each polling worker now schedules its polling through a task handler in `workers/tasks/`; config restart triggers are retained.
- A Docker-based test command is configured, but there are no tracked `appear-x` test files, so it currently skips Jest.

## Review: Partial or Unverified

- MPEG decoder and JPEG-XS tabs are placeholders rather than working controls; J2K support is not planned.
- The config UI requests live validation for address and credentials, but no validation route is mounted in the container API.
- Some routes use `express-async-handler`; others catch errors locally. Several services/utilities log and return `false` rather than consistently propagating actionable errors.
- Startup failures now exit non-zero, and polling task failures are logged and rethrown; verify the scheduler’s runtime failure/recovery behavior.
- The chassis-data freshness check exists, but there is no dedicated heartbeat task.
- Local edits are keyed by service ID. The proposed device identity is commented out, while the MPEG worker clears local edits when it starts; confirm intended behavior when a device changes.
- API method names include explicit versions; verify the versions against supported chassis firmware before changing them.

## Recommended Plan

1. Confirm supported device/firmware versions and decide whether MPEG decode, LED color, multi-IP-card outputs, IPv6, broader resolutions, and fractional bitrates are in scope. Keep out-of-scope limitations documented; JPEG-XS encode/decode is in scope, J2K is not.
2. Close user-visible gaps: implement or remove live-validation hooks, and show operation failures against the affected item where practical.
3. Standardize routes, services, and utilities on thin async routes, explicit service errors, and the shared logger; remove filename-style log prefixes.
4. Verify scheduled-task failure/recovery behavior, and settle heartbeat and device-scoped local-data behavior.
5. Add focused Docker-run Jest tests, then update the module README/changelog as behavior changes.

## Reference Patterns

- Worker scheduling and startup handling: [arista-switch worker](../arista-switch/container/workers/worker.js) and its `workers/tasks/` handlers.
- Thin async route and throwing/logging service: [bmd-videohub route](../bmd-videohub/container/api/routes/route.js) and [bmd-videohub service](../bmd-videohub/container/services/videohub-route.js).

- on encoders changes check if viudeo profile has multipl exncodes using it
- warn if using ULL and AVC
- DSCP should be in the config
