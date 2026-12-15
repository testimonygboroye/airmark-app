# Airmark — engineering continuation (2026-12-15)

**Run time:** 2026-12-15 16:02 WAT  
**Repository:** `testimonygboroye/airmark-app`  
**Default-branch baseline:** [417e81d2fb4967f80503e17f8211b113dca624d0](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0)  
**Maintenance/report branch:** `docs/engineering-status-2026-12-14`  
**Existing implementation PRs:** [#4 — public socket event isolation](https://github.com/testimonygboroye/airmark-app/pull/4), [#10 — Jest test type-check configuration](https://github.com/testimonygboroye/airmark-app/pull/10)

## Repository inspection

Reviewed README, root/backend/frontend package scripts, recent main commits, open PRs/issues, Build Check workflow, Vercel configuration, main-branch Socket.IO authentication and room routing, and the current PR #4 authorization implementation. No open GitHub issues were returned. Seven open PRs were present at inspection.

## Security finding — public event socket isolation remains unresolved on main

The current default-branch `backend/src/sockets/index.ts` still places a public-share socket into `team:<teamId>` after resolving its share token. That private team room carries internal team coordination and camera/OBS events. Main also still accepts client-supplied target/team identifiers in the legacy WebRTC handlers without the event/assignment checks now present in the review branch.

The existing [PR #4](https://github.com/testimonygboroye/airmark-app/pull/4) contains the corrective design:
- Binds a public share socket to the exact event resolved from its token.
- Uses an event-only public room instead of the private team room.
- Requires live event state, active team membership and the assigned live camera operator before relaying public WebRTC offers/ICE.
- Validates authenticated camera signalling against live event, membership and operator assignment.
- Prevents public sockets from issuing camera-control events and scopes public state broadcasts to live event/assignment state.

PR #4 is stacked on [PR #1](https://github.com/testimonygboroye/airmark-app/pull/1), so its security correction is not effective on main until the dependency chain is reviewed and integrated. This is a high-priority unresolved security issue, not a claim that main is already fixed.

## CI and verification

- [PR #4 current head checks](https://github.com/testimonygboroye/airmark-app/commit/6ecee30362a591c860f6e37c320e42dcf4061f85/checks): backend and frontend checks both completed successfully in [run #48324284713](https://github.com/testimonygboroye/airmark-app/actions/runs/48324284713) on 9 December. This is the current recorded head check evidence; no new run was triggered in this follow-up.
- [PR #10 Build Check #49307464144](https://github.com/testimonygboroye/airmark-app/actions/runs/49307464144): frontend production build, backend production build and Jest test-file TypeScript check passed.
- Local tests were not rerun in this follow-up because no application code changed.

## Security, privacy and release

- No authentication, membership, tenant, WebRTC, storage or user-data behavior was changed in this run.
- No secrets were added or logged.
- PR #4 and PR #10 remain committed/open/unmerged/undeployed. Report PR #9 remains open and stacked on PR #10.
- The previously reported Vercel account-level preview restriction was not re-tested in this run; no deployment or workaround was attempted.
- No production data, migrations or credentials were modified.

## Incomplete items and exact next actions

1. Review PR #1 and PR #4 as one dependency chain; do not merge PR #4 before its base is integrated.
2. Re-run Build Check on the latest integrated security head before merge.
3. Confirm event-only public socket rooms and all camera signaling paths with an end-to-end Socket.IO regression test.
4. Complete package-level dependency vulnerability triage before any upgrades.
5. Re-test Vercel preview availability during the weekly release review; an account-level owner action may be required if the platform continues to block previews.

## Status

No new application-code commit in this run. Public socket isolation remains fixed only in the open review PR, not on main. Documentation is committed on the existing report branch. No merge or deployment.


## 15 December 2026 — 16:02 WAT security-test extension

The public-share room-isolation correction in [PR #4](https://github.com/testimonygboroye/airmark-app/pull/4) had authorization-helper tests but lacked a direct regression test for the Socket.IO connection handler's actual room joins. Added:
- `backend/tests/socketRooms.test.ts`: verifies a public socket joins only its user room and exact `public-event:<eventId>` room, never the private `team:<teamId>` room.
- A second test verifies public sockets cannot trigger authenticated `webrtc:camera-ready` or `webrtc:camera-stopped` broadcasts.
- `backend/package.json`: includes the new test in `test:unit`.

Final code head [090517e](https://github.com/testimonygboroye/airmark-app/commit/090517e34869a379413d77be3dbc7efb98fb0f9e) passed [Build Check #49573140774](https://github.com/testimonygboroye/airmark-app/actions/runs/49573140774): backend production TypeScript build, Jest test-file type-check, 3 targeted suites / 25 tests, and frontend production build all passed. Two intermediate CI runs failed on mock typing/self-referential test types; those errors were corrected before the passing head and remain visible in Actions history.

**Security status:** main still contains the public team-room join. PR #4 is still stacked on PR #1 and remains open/draft/unmerged/undeployed. The new tests reduce regression risk but do not make the main branch safe until the dependency chain is integrated. No deployment or production data change occurred.
