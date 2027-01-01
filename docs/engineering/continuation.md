# Airmark Engineering Continuation Log

## 2026-12-20 — transactional deletion revalidation

- Main baseline: [417e81d](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0).
- Rechecked README, root runtime package manifest, main implementation, open PRs/issues and latest CI. No open issues returned.
- PR #11 head [3c68b873](https://github.com/testimonygboroye/airmark-app/commit/3c68b873f23e5857a769ce05dcaa89da0611779e) remains open/unmerged and stacked on PR #1. Build Check #50507107559 passed backend TypeScript build, Jest TS config check, isolated test-target safety tests and frontend production build.
- No additional source edit was justified. Prior dependency audit reported 40 advisories (25 moderate, 10 high, 5 critical); this run did not re-audit or apply blind upgrades.
- No production database, credentials, migrations or deployments touched.
- [Full 20 December continuation report](CONTINUATION_2026-12-20.md).

- 2026-12-20 follow-up: PR #4 public socket/WebRTC security Build Check #50505416761 passed; PR #4 and PR #11 both remain stacked on PR #1 and unmerged.

- 2026-12-20 deployment visibility: connected Vercel team lists only `tgo-devstudio-prime`; no Airmark project is linked in the accessible team, so any automatic Airmark preview cannot be verified here. No deployment action was invoked.


## 2026-12-31 run 11

- Rechecked main [417e81d](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0), README, package scripts, Build Check, open PRs/issues and current dependency-audit branch.
- Updated .github/workflows/dependency-audit-preview.yml on [PR #16](https://github.com/testimonygboroye/airmark-app/pull/16), commit [c8879cdf](https://github.com/testimonygboroye/airmark-app/commit/c8879cdf40f707008913b53164f25f5d0e7b280e): invalid audit JSON/registry errors and high/critical advisories now fail the workflow; moderate findings remain reported/non-blocking.
- New-head Build Check [#52981756508](https://github.com/testimonygboroye/airmark-app/actions/runs/52981756508) passed. Prior-head audit and Node 22/24 checks passed; the new audit-gate workflow itself still needs a dedicated run. Last verified audit: 18 moderate, 0 high, 0 critical.
- Dated report: [2026-12-31 run 11](https://github.com/testimonygboroye/airmark-app/blob/docs/engineering-status-2026-12-14/docs/engineering/runs/2026-12-31-run11.md).
- PR #16 remains stacked on PR #14; no merge, deployment, migration or production-data change.


## Final audit verification — 31 December 2026

- PR #16 latest code head [23589145](https://github.com/testimonygboroye/airmark-app/commit/23589145dcb36f4457b3dfc5e26f33e12f71d8dc) passed the new dependency audit workflow [#52982313244](https://github.com/testimonygboroye/airmark-app/actions/runs/52982313244) and Build Check [#52982313237](https://github.com/testimonygboroye/airmark-app/actions/runs/52982313237).
- The audit reported 18 moderate, 0 high and 0 critical advisories. The listed findings are in the Jest/test-tooling dependency chain, including glob/minimatch. The audit output's suggested Jest 30.2.0 remediation is marked semver-major/downgrade; no blind downgrade was applied.
- The audit job successfully ran locked install, audit reporting, backend build, Jest TypeScript test-file check and isolated unit tests. Build Check passed frontend and backend jobs.
- The new PR trigger for main and the stacked PR #14 base branch is active and the fail-closed gate is verified on the latest head.


## Documentation-branch CI blocker — 31 December 2026

The latest Build Check on this documentation branch, [#52982570842](https://github.com/testimonygboroye/airmark-app/actions/runs/52982570842), passed the frontend production build and backend production build but failed the backend Jest test-file TypeScript check with TS6059: backend/tests/*.ts is outside the inherited rootDir backend/src. This is the known main-branch test-config defect addressed by [PR #1](https://github.com/testimonygboroye/airmark-app/pull/1), which is still open/unmerged. The report-only PR #9 targets main, so its CI remains blocked until PR #1 is integrated or the docs branch is intentionally retargeted; no rebase/merge was performed. PR #16 is stacked through the corrected test-config branch and its latest Build Check and audit both passed.


## Latest docs-branch rerun — 31 December 2026

The newest documentation-branch Build Check [#52982844497](https://github.com/testimonygboroye/airmark-app/actions/runs/52982844497) repeated the same TS6059 failure in the backend test-file typecheck. Frontend production build and backend production build passed; only the test-file typecheck failed. The exact files reported were backend/tests/auth.test.ts, globalSetup.ts, health.test.ts and permissions.test.ts, all outside rootDir backend/src. The failure remains attributable to the unmerged test-config correction in PR #1, not the documentation changes.


## Latest confirmation — 31 December 2026

Build Check [#52983164347](https://github.com/testimonygboroye/airmark-app/actions/runs/52983164347) on the newest docs branch head again passed frontend production build and backend production build, then failed only the backend test-file typecheck with the same TS6059 rootDir errors in auth.test.ts, globalSetup.ts, health.test.ts and permissions.test.ts. This confirms the documentation branch remains blocked by the unmerged main test-config fix in PR #1.


## Latest docs-branch run — 31 December 2026

Build Check [#52983308007](https://github.com/testimonygboroye/airmark-app/actions/runs/52983308007) repeated the same TS6059 backend test-file rootDir error. Frontend/backend production builds passed; backend test-file typecheck failed. This remains the known main-branch defect addressed by open/unmerged PR #1.


## 2027-01-01 — engineering run 13

- Rechecked main [417e81d2](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0), README, backend/frontend package scripts, build workflow, dependency audit and open PRs/issues.
- PR #1 head [d1a50173](https://github.com/testimonygboroye/airmark-app/commit/d1a501734542cf9d8de2d77428974fee54f3387c) passed Build Check [#53156089646](https://github.com/testimonygboroye/airmark-app/actions/runs/53156089646): backend `npm install --include=dev`, `npm run build`, `npx tsc -p tsconfig.jest.json --noEmit`; frontend `npm install`, `npm run build`.
- PR #16 head [23589145](https://github.com/testimonygboroye/airmark-app/commit/23589145dcb36f4457b3dfc5e26f33e12f71d8dc) passed dependency audit [#52982313244](https://github.com/testimonygboroye/airmark-app/actions/runs/52982313244) and build [#52982313237](https://github.com/testimonygboroye/airmark-app/actions/runs/52982313237). Latest report: 18 moderate, 0 high/critical advisories.
- Docs PR #9 still fails test-file typechecking at TS6059 in [#52983435930](https://github.com/testimonygboroye/airmark-app/actions/runs/52983435930); PR #1 contains the correction but remains unmerged and is not in this docs branch.
- Report: [2027-01-01 run 13](./runs/2027-01-01-run13.md). No new product code, deployment or production-data change.


### Run 13 report-head verification

- The report/continuation update's Build Check [#53157797083](https://github.com/testimonygboroye/airmark-app/actions/runs/53157797083) reproduced the same TS6059 test-root failure on the docs branch; frontend build passed. PR #1's rootDir fix remains the known prerequisite and is still unmerged.


- Latest docs-branch Build Check [#53158047894](https://github.com/testimonygboroye/airmark-app/actions/runs/53158047894) again passed frontend build but failed backend test-file typechecking with TS6059. PR #1's rootDir fix remains the required prerequisite.
