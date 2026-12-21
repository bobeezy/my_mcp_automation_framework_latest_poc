// npm run cases:manual
// npm run cases:manual -- --case TC-WEB-LOGIN-M001 --result pass --note "text"
// Records one manual result into runs/manual-<date>/manifest.json. A later result for the same case that day replaces the earlier one.
require('../utils/loadEnv');

const readline = require('readline/promises');
const { stdin, stdout } = require('process');
const { loadCases } = require('../utils/caseStore');
const { manualRunId, readManifest, writeManifest, summarize } = require('../utils/runs');

const RESULT_TO_STATUS = { pass: 'passed', fail: 'failed', skip: 'skipped' };

function parseArgs(argv) {
  const read = (flag) => {
    const index = argv.indexOf(flag);
    return index >= 0 ? argv[index + 1] : undefined;
  };
  return { caseId: read('--case'), result: read('--result'), note: read('--note') };
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function recordResult({ caseData, result, note }) {
  const runId = manualRunId();
  let manifest;
  try {
    manifest = readManifest(runId);
  } catch {
    manifest = { runId, createdAt: new Date().toISOString(), kind: 'manual', target: process.env.WEB_BASE_URL || null, summary: {}, tests: [] };
  }

  manifest.tests = manifest.tests.filter((test) => test.caseId !== caseData.id);
  manifest.tests.push({
    caseId: caseData.id,
    jiraKey: caseData.jiraKey || null,
    reviewStatus: caseData.reviewStatus,
    title: caseData.title,
    project: 'manual',
    status: RESULT_TO_STATUS[result],
    retry: 0,
    durationMs: null,
    evidence: { attachments: [], trace: null, video: null, browserstackSessionUrl: null },
    error: null,
    note: note || null,
    recordedAt: new Date().toISOString()
  });
  manifest.summary = summarize(manifest.tests);

  return writeManifest(runId, manifest);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const manualCases = [...loadCases().values()].filter((caseData) => caseData.type === 'manual');
  if (manualCases.length === 0) fail('No manual cases found under cases/manual/.');

  const interactive = !args.caseId || !args.result;
  if (interactive && !stdin.isTTY) {
    fail('Pass --case, --result and optionally --note when running without a terminal.');
  }

  let caseId = args.caseId;
  let result = args.result;
  let note = args.note;

  if (interactive) {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    if (!caseId) {
      console.log('Manual cases:');
      for (const caseData of manualCases) {
        console.log(`  ${caseData.id} (${caseData.reviewStatus}) - ${caseData.title}`);
      }
      caseId = (await rl.question('Case id: ')).trim();
    }
    if (!result) {
      result = (await rl.question('Result (pass/fail/skip): ')).trim().toLowerCase();
    }
    if (note === undefined) {
      note = (await rl.question('Note (optional): ')).trim();
    }
    rl.close();
  }

  const caseData = manualCases.find((item) => item.id === caseId);
  if (!caseData) fail(`${caseId} is not a manual case under cases/manual/.`);
  if (!RESULT_TO_STATUS[result]) fail('Result must be pass, fail or skip.');

  const file = recordResult({ caseData, result, note });
  console.log(`Recorded ${caseData.id} as ${result} (${caseData.reviewStatus}) in ${file.replace(`${process.cwd()}/`, '')}`);
  if (caseData.reviewStatus !== 'approved') {
    console.log('Note: this case is still a draft. The result is recorded but the case is not approved coverage.');
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
