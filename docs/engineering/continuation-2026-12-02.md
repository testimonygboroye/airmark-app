# Engineering continuation — 2 December 2026

**Run timestamp:** 2026-12-02 16:00 Africa/Lagos  
**Repository:** https://github.com/testimonygboroye/airmark-app  
**Inspected main:** 417e81d2fb4967f80503e17f8211b113dca624d0  
**Review branch:** fix/backend-jest-tsconfig-rootdir-20261126  
**Review:** [PR #1](https://github.com/testimonygboroye/airmark-app/pull/1)

## Scope and inspection

Inspected README, root/backend/frontend package manifests, Vercel configuration, recent commits, the open PR, CI and test-target validation. Airmark remains maintenance-only and Vercel-only; no new product module was added.

## Current implementation

PR #1 corrects the backend Jest TypeScript root, adds locked installs, and prevents account-creating integration tests from silently targeting a live service. TEST_BASE_URL must be explicit; embedded URL credentials and the known legacy live Render API hostname are rejected; remote targets require explicit disposable-staging opt-in. The PR updates the README from Render hosting to Vercel hosting, matching the repository's Vercel configuration and the user's hosting constraint.

The PR branch's vercel.json explicitly sets git.deploymentEnabled=false for fix/backend-jest-tsconfig-rootdir-20261126. This is a branch-specific deployment suppression, so report-only commits on this review branch should not generate a Vercel preview. This setting is on the unmerged review branch, not main. Vercel documents this branch-level configuration in its Git settings: https://vercel.com/docs/project-configuration/git-configuration.

## Verification

GitHub Actions [Build Check #46667675780](https://github.com/testimonygboroye/airmark-app/actions/runs/46667675780) passed on head 0ac940accef9f1875ff09c1d022feceaf3a22dc7.

Commands:

- Backend: npm ci --include=dev, npm run build, npx tsc -p tsconfig.jest.json --noEmit, npm run test:unit.
- Frontend: npm ci, npm run build.

The full HTTP integration suite was not run because it creates accounts and requires an explicitly selected isolated target. No local test suite was executed in this runtime.

## Security and deployment

The CI unit tests do not call a deployed service. No account was created, no credentials were changed, and no production deployment was initiated. The Vercel suppression is a review-branch setting and is not yet on main.

## Status and next actions

PR #1 remains open, committed, unmerged and undeployed. Main README still contains the old Render hosting description until the PR is reviewed and merged. Keep remote account-creating integration tests restricted to disposable staging.

## Deployment verification — 2 December 2026

Read-only Vercel inspection found the review branch's latest Deploy Preview is still the older READY deployment [dpl_8obzk5BKSNNoLXS3NXQJQs22dSW5](https://vercel.com/testimonygboroye/airmark-app/8obzk5BKSNNoLXS3NXQJQs22dSW5), created 1 December 2026 at 14:19:54 UTC from commit 685925a5. The current PR head is 0ac940ac and has not been deployed as a new preview. The PR branch's vercel.json has git.deploymentEnabled=false for this branch, so subsequent daily report pushes are suppressed. This is preview state only; no production deployment was initiated or claimed.
