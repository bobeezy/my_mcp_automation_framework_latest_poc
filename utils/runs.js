const fs = require('fs');
const path = require('path');
const { ROOT } = require('./caseStore');

const RUNS_DIR = path.join(ROOT, 'runs');

// Automated runs: runs/2026-11-20T09-15-00Z/manifest.json
function newRunId(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/:/g, '-');
}

// Manual results for one day share one folder: runs/manual-2026-11-20/manifest.json
function manualRunId(date = new Date()) {
  return `manual-${date.toISOString().slice(0, 10)}`;
}

function manifestPath(runId) {
  return path.join(RUNS_DIR, runId, 'manifest.json');
}

// Automated tests are counted by status. Manual results are counted separately.
function summarize(tests) {
  const automated = tests.filter((test) => test.project !== 'manual');
  return {
    passed: automated.filter((test) => test.status === 'passed').length,
    failed: automated.filter((test) => !['passed', 'skipped'].includes(test.status)).length,
    skipped: automated.filter((test) => test.status === 'skipped').length,
    manual: tests.length - automated.length
  };
}

function readManifest(runId) {
  const file = manifestPath(runId);
  if (!fs.existsSync(file)) {
    throw new Error(`No manifest for run ${runId}. Expected runs/${runId}/manifest.json`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeManifest(runId, manifest) {
  const file = manifestPath(runId);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  return file;
}

// Newest first, by the createdAt stamp inside each manifest.
function listRunIds() {
  if (!fs.existsSync(RUNS_DIR)) return [];
  return fs
    .readdirSync(RUNS_DIR)
    .filter((name) => fs.existsSync(manifestPath(name)))
    .map((name) => ({ name, createdAt: readManifest(name).createdAt || '' }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((item) => item.name);
}

module.exports = {
  RUNS_DIR,
  newRunId,
  manualRunId,
  summarize,
  readManifest,
  writeManifest,
  listRunIds
};
