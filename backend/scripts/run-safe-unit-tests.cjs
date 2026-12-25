const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const backendRoot = path.resolve(__dirname, "..");
const safeTestFiles = [
  "tests/testTarget.test.ts",
  "tests/socketAuth.test.ts",
  "tests/socketRooms.test.ts",
  "tests/teamDeletion.test.ts",
  "tests/teamLifecycle.test.ts",
].filter((relativePath) => fs.existsSync(path.join(backendRoot, relativePath)));

if (safeTestFiles.length === 0) {
  console.error("[test:unit] No approved isolated unit-test files were found.");
  process.exit(1);
}

const jestBin = require.resolve("jest/bin/jest", { paths: [backendRoot] });
console.log("[test:unit] Running isolated suites:", safeTestFiles.join(", "));
const result = spawnSync(
  process.execPath,
  [jestBin, "--runInBand", "--runTestsByPath", ...safeTestFiles],
  { cwd: backendRoot, stdio: "inherit" },
);

if (result.error) {
  console.error("[test:unit] Failed to start Jest:", result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
