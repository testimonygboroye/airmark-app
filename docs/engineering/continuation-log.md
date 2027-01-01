# Engineering continuation log

## 2026-11-27

- Inspected main at `417e81d2fb4967f80503e17f8211b113dca624d0`, README, backend/frontend package scripts and lockfiles, recent commits, PR #1 and CI.
- PR #1 branch `fix/backend-jest-tsconfig-rootdir-20261126` contains the Jest TypeScript rootDir correction and integration-test target safety checks; latest Build Check passed at `9ccd6f49da9f6bed8861ad718a75b58fb258ca67`.
- A docs-only PR from main reproduced the pre-existing TS6059 rootDir failure. The report is being moved to PR #1's branch; the redundant docs-only PR is being closed.
- No new application source changes or deployments were made in this run.
- Next: review/merge PR #1 through the normal owner process; keep account-creating integration tests isolated from production.

- Moved the report onto existing maintenance PR #1 and closed redundant docs-only PR #2. Latest Build Check 46016606428 passed backend build/typecheck/safety tests and frontend build at `86aaa6c0c6dabec876c18ce90f9a04955c7bd913`.

- Rechecked final PR #1 head `c32323f5a8ac742432038e497bd398ab70ba8056`; Build Check run 46016952227 passed backend build/typecheck/safety tests and frontend build.


## 2026-12-01
- Published [continuation report](continuation-2026-12-01.md); inspected main `417e81d2fb4967f80503e17f8211b113dca624d0`, README, backend/frontend scripts, Vercel config and PR #1.
- PR #1 head `4df083c537d8bbdcea3a4db2aaef42735cdaa749` passed Build Check [#46278910213](https://github.com/testimonygboroye/airmark-app/actions/runs/46278910213).
- Existing PR includes safe test-target isolation and the Vercel-only README correction. No further code change or deployment this run.


- 1 Dec deployment-policy correction: report push triggered one automatic Vercel preview (`dpl_8obzk5BKSNNoLXS3NXQJQs22dSW5`, commit `685925a5de7225744ae1a08ab3448cf8a879f882`). No production promotion occurred. Added branch-specific `git.deploymentEnabled=false` for this maintenance branch in `vercel.json` commit `aeb2e6f09fcfe806a9d23fe11891c1614d7ac14b`; subsequent deployment lookup showed no newer preview.

## 2026-12-02
- Inspected main 417e81d2, README, root/backend/frontend package manifests, Vercel configuration, open PR #1 and CI.
- PR #1 head 0ac940ac passed Build Check #46667675780. The branch README now identifies Vercel hosting, and vercel.json disables deployments for this review branch.
- Account-creating HTTP integration tests remain gated to explicit disposable targets. No new source change, merge or deployment.
- Read-only Vercel check: existing READY preview remains on older commit 685925a5 (1 Dec); current PR head 0ac940ac has no new preview because vercel.json disables deployments for this review branch. No production deploy.

## 2026-12-03
- Inspected main `417e81d2fb4967f80503e17f8211b113dca624d0`, README, root/backend/frontend scripts, Vercel config, open PR #1/issues, test-target guard and CI. No open issues returned; main has no `docs/` directory.
- No additional source defect; PR #1 head `5cf0d944618fe2bb8ff7aeae0b87f4c95f21612b` passed Build Check #46911911717: backend `npm ci --include=dev`, build, Jest TypeScript test-file check and isolated safety unit tests; frontend `npm ci` and build.
- Vercel-only constraint preserved. Review branch has preview deployment disabled; existing old READY preview is not production. PR remains unmerged/undeployed. [Dated report](continuation-2026-12-03.md).


## 2027-01-01 run 12

- Rechecked main [417e81d](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0), README, backend/frontend manifests, Build Check, Jest TypeScript configuration, open PRs/issues and latest logs. No open non-PR issues returned.
- Docs branch Build Check [#52983435930](https://github.com/testimonygboroye/airmark-app/actions/runs/52983435930) reproduced TS6059 at `npx tsc -p tsconfig.jest.json --noEmit`; existing [PR #1](https://github.com/testimonygboroye/airmark-app/pull/1) already sets Jest `rootDir: "."`.
- PR #16 Build Check #52982313237 and dependency audit #52982313244 passed; audit remains 18 moderate / 0 high / 0 critical. No blind forced upgrade.
- No new application source change, secret/auth change, merge or deployment. Report: [2027-01-01 run 12](./runs/2027-01-01-run12.md). Next: fresh PR #1 CI, then review stacked PR order.

## 2027-01-01 final verification

- Current PR #1 head [ad07c51](https://github.com/testimonygboroye/airmark-app/commit/ad07c51320090430b1f5723204d3ac5ded9959ff) passed [Build Check #53154506524](https://github.com/testimonygboroye/airmark-app/actions/runs/53154506524). PR #1 remains open/unmerged/undeployed.
