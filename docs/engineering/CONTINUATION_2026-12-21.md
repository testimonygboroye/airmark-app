# Airmark — Engineering Continuation — 21 December 2026

**Main:** [417e81d2fb4967f80503e17f8211b113dca624d0](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0)  
**PR #11:** branch `fix/airmark-team-delete-atomicity-20261219`, current head [0aea4f3cad7e3e61a05ee01f1983f47a30d18673](https://github.com/testimonygboroye/airmark-app/commit/0aea4f3cad7e3e61a05ee01f1983f47a30d18673), based on PR #1 branch `fix/backend-jest-tsconfig-rootdir-20261126` at [78134fe5652f3c76b602550a37a78266a21ea336](https://github.com/testimonygboroye/airmark-app/commit/78134fe5652f3c76b602550a37a78266a21ea336).  
**PR #4:** branch `fix/airmark-public-socket-event-isolation-20261204-qa`, head [6582c34aed3bb85ede46b966df52ae862711c430](https://github.com/testimonygboroye/airmark-app/commit/6582c34aed3bb85ede46b966df52ae862711c430).  
**Documentation PR #9:** branch `docs/engineering-status-2026-12-14`, head [889cd98cc7dad4f7aacd4462b9869e6c737b501e](https://github.com/testimonygboroye/airmark-app/commit/889cd98cc7dad4f7aacd4462b9869e6c737b501e).

## Inspection and verification

README, backend/frontend package scripts, team deletion and invite/email-verification code paths, and the Build Check workflow were inspected.

- PR #11 Build Check [#50507107559](https://github.com/testimonygboroye/airmark-app/actions/runs/50507107559) passed backend TypeScript build, Jest test-file typecheck, isolated `testTarget.test.ts` unit tests (6/6), and frontend production build.
- PR #4 Build Check [#50505416761](https://github.com/testimonygboroye/airmark-app/actions/runs/50505416761) passed backend and frontend jobs.
- **The new `backend/tests/teamDeletion.test.ts` is not included in the current isolated test command.** The passing PR #11 run executed `npm run test:unit` → `jest --runInBand --runTestsByPath tests/testTarget.test.ts`; it did not execute the team-deletion regression file.
- A package-script extension was briefly attempted and reverted because the stacked PR base already owns the Jest script. The final package content is restored. The current head has no fresh CI run after that revert-only commit; the prior passing CI remains evidence for the unchanged application code, not a new run on the latest SHA.

## New blocking finding

Two comments were added to [PR #11](https://github.com/testimonygboroye/airmark-app/pull/11):

1. **Concurrent invite acceptance can create an orphan membership.** `invite.controller.ts::acceptMyInvite` and `auth.controller.ts::verifyEmail` create Membership records outside the deletion transaction. A request can read a pending invite before deletion, then insert membership after the deletion transaction's membership cleanup snapshot. The invite update can fail after the insert, leaving membership linked to a deleted team. The acceptance flows need a transactionally conditional pending→accepted invite transition and a shared team-lifecycle write/guard that conflicts with deletion; add concurrency tests for both acceptance paths.
2. **The team-deletion regression test is not executed by CI.** Add it to the safe targeted test suite after resolving the stacked-base configuration.

## Production and security status

- Render frontend live at [6ab49b4f](https://github.com/testimonygboroye/airmark-app/commit/6ab49b4f2bde9010851aaa5bd84240d64cff3f23), deployment 1 October.
- Render backend live at [417e81d2](https://github.com/testimonygboroye/airmark-app/commit/417e81d2fb4967f80503e17f8211b113dca624d0), deployment 13 October.
- PR #4/#11 remain unmerged and undeployed.
- No production database, user data, credentials or secrets were changed.
- Prior dependency installation reported 40 advisories (25 moderate, 10 high, 5 critical); this run did not re-audit the advisory database or apply upgrades.

## Next actions

1. Fix the invite/deletion concurrency race before merging PR #11.
2. Ensure `teamDeletion.test.ts` executes in a safe CI test target.
3. Rebase/refresh the stacked PR chain and rerun full CI on the final head.
4. Review dependency advisories individually; do not blindly upgrade.

## Exact source-branch changes made during this run

- [cbca0f60](https://github.com/testimonygboroye/airmark-app/commit/cbca0f6037465c4b421790adb74e4424dd81721f) temporarily changed `backend/package.json` to include `tests/teamDeletion.test.ts` in the isolated test target.
- [233f59dc](https://github.com/testimonygboroye/airmark-app/commit/233f59dcf7242563f04e4bd1993420dc79d262df) restored `backend/package.json` to its pre-run content to avoid conflicting with the stacked PR #1 base. The final file content matches the original blob; no net application change remains from this trial.
- No fresh workflow run was returned for the revert-only head. The prior passing run #50507107559 remains representative of the unchanged application files but does not execute the team-deletion test.

## Follow-up CI test-runner implementation

The earlier broad `jest --runInBand tests` trial failed because it also selected the integration suites `auth.test.ts`, `permissions.test.ts` and `health.test.ts`, which require an explicit disposable `TEST_BASE_URL`. Those failures were not production-data tests. The runner was narrowed safely:

- [fc296cc0](https://github.com/testimonygboroye/airmark-app/commit/fc296cc08b93232c93c3dcd44ea88a7aeeae7bda) added `backend/scripts/run-safe-unit-tests.cjs`, which selects only existing isolated test files: `testTarget`, `socketAuth`, `socketRooms`, and `teamDeletion`.
- [da8d401f](https://github.com/testimonygboroye/airmark-app/commit/da8d401f28ff8f999616a38936af8d33ce7c303a) changed the PR #1 base package script to invoke that runner.
- [cd7f29ae](https://github.com/testimonygboroye/airmark-app/commit/cd7f29aefc9f37ec1c519b582e8936f6ce757724) aligned the PR #4 package script; [0aea4f3c](https://github.com/testimonygboroye/airmark-app/commit/0aea4f3cad7e3e61a05ee01f1983f47a30d18673) aligned PR #11.
- Local syntax validation of the runner source passed with `node --check`. New GitHub Actions results for these final heads were not returned yet; do not claim the expanded suites passed until those runs complete.
- PR #1, #4 and #11 currently report mergeable. PR #11's concurrent invite/deletion race remains a separate blocking issue.

## Final CI result for the safe test runner

The final runner commits are now verified:

- PR #1 base branch head [da8d401f](https://github.com/testimonygboroye/airmark-app/commit/da8d401f28ff8f999616a38936af8d33ce7c303a): [CI #50821372591](https://github.com/testimonygboroye/airmark-app/actions/runs/50821372591) passed; 1 suite / 6 tests.
- PR #4 head [cd7f29ae](https://github.com/testimonygboroye/airmark-app/commit/cd7f29aefc9f37ec1c519b582e8936f6ce757724): [CI #50821375126](https://github.com/testimonygboroye/airmark-app/actions/runs/50821375126) passed; 3 suites / 28 tests.
- PR #11 head [0aea4f3c](https://github.com/testimonygboroye/airmark-app/commit/0aea4f3cad7e3e61a05ee01f1983f47a30d18673): [CI #50821382019](https://github.com/testimonygboroye/airmark-app/actions/runs/50821382019) passed; 2 suites / 10 tests, including `tests/teamDeletion.test.ts`.

The earlier test-execution gap is resolved. The concurrent invite acceptance/email-verification race remains unresolved and blocks PR #11 from being considered safe to merge.
