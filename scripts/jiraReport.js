// npm run jira:report [-- --run <runId>]
// Builds one comment per Jira key from a run manifest and prints it.
// Posts only when JIRA_SYNC=true. It never creates a bug and never changes the story status.
require('../utils/loadEnv');

const { readManifest, listRunIds, summarize } = require('../utils/runs');
const { getJiraGateway } = require('../clients/jira/getJiraGateway');

const STATUS_LABEL = { passed: 'passed', failed: 'failed', skipped: 'skipped', timedOut: 'failed', interrupted: 'failed' };

function parseArgs(argv) {
  const runIndex = argv.indexOf('--run');
  return { run: runIndex >= 0 ? argv[runIndex + 1] : null };
}

function buildComment(manifest, entries) {
  const counts = summarize(entries);
  const projects = [...new Set(entries.map((entry) => entry.project))].join(', ');
  const lines = [
    `QA run ${manifest.runId}`,
    `Target: ${manifest.target || 'n/a'}`,
    `Project: ${projects}`,
    `Passed ${counts.passed}, failed ${counts.failed}, skipped ${counts.skipped}, manual ${counts.manual}`,
    ''
  ];

  for (const entry of entries) {
    const label = STATUS_LABEL[entry.status] || entry.status;
    const review = entry.reviewStatus === 'approved' ? 'approved' : `${entry.reviewStatus}, not approved`;
    const manual = entry.project === 'manual' ? ' (manual)' : '';
    lines.push(`${entry.caseId} (${review}) ${label}${manual} - ${entry.title}`);
    if (entry.error) {
      lines.push(`  Failure: ${entry.error.split('\n')[0]}`);
    }
    if (entry.note) {
      lines.push(`  Note: ${entry.note}`);
    }
  }

  const sessions = entries.map((entry) => entry.evidence?.browserstackSessionUrl).filter(Boolean);
  lines.push('');
  lines.push('No bug was created by this run.');
  lines.push(`BrowserStack session: ${sessions.length > 0 ? sessions.join(', ') : 'none on this run'}`);
  return lines.join('\n');
}

async function main() {
  const { run } = parseArgs(process.argv.slice(2));
  const runId = run || listRunIds()[0];
  if (!runId) {
    console.error('No runs found under runs/. Run npm run test:web first, or pass --run <runId>.');
    process.exit(1);
  }

  const manifest = readManifest(runId);
  const linked = manifest.tests.filter((test) => test.jiraKey);
  const unlinkedCount = manifest.tests.length - linked.length;

  if (linked.length === 0) {
    console.log(`Run ${runId} has no tests linked to a Jira key. Nothing to report.`);
    return;
  }

  const keys = [...new Set(linked.map((test) => test.jiraKey))];
  const shouldSync = process.env.JIRA_SYNC === 'true';
  const gateway = shouldSync ? getJiraGateway() : null;

  for (const key of keys) {
    const entries = linked.filter((test) => test.jiraKey === key);
    const comment = buildComment(manifest, entries);

    console.log(`--- ${key} ---`);
    console.log(comment);
    console.log('');

    if (gateway) {
      await gateway.addComment(key, comment);
      console.log(`Posted to ${key}.`);
    }
  }

  if (!shouldSync) {
    console.log('Dry run. Nothing was posted. Set JIRA_SYNC=true to post these comments.');
  }
  if (unlinkedCount > 0) {
    console.log(`${unlinkedCount} test(s) in this run have no Jira key and were left out.`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
