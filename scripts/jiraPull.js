// npm run jira:pull -- KAN-6 [--force]
// Reads a Jira story and writes DRAFT cases to cases/drafts/<KEY>.json.
// Drafts are not run. A QA reviewer moves each case into cases/ and approves it.
require('../utils/loadEnv');

const fs = require('fs');
const path = require('path');
const { CASES_DIR, JIRA_KEY_PATTERN } = require('../utils/caseStore');
const { parseAcceptanceCriteria } = require('../utils/jiraText');
const { getJiraGateway } = require('../clients/jira/getJiraGateway');

const MAX_TITLE_LENGTH = 120;

function draftCasesFrom(issue) {
  const criteria = parseAcceptanceCriteria(issue.descriptionText);
  const jiraKey = issue.key;

  if (criteria.items.length > 0) {
    return criteria.items.map((item, index) => ({
      id: `DRAFT-${jiraKey}-${String(index + 1).padStart(2, '0')}`,
      title: item.length > MAX_TITLE_LENGTH ? `${item.slice(0, MAX_TITLE_LENGTH - 3)}...` : item,
      type: null,
      priority: null,
      jiraKey,
      reviewStatus: 'draft',
      source: 'acceptance-criteria',
      steps: [],
      expected: item,
      automation: null
    }));
  }

  // No usable acceptance criteria: one draft holding the whole description, for a QA to split by hand.
  return [
    {
      id: `DRAFT-${jiraKey}-01`,
      title: issue.summary || jiraKey,
      type: null,
      priority: null,
      jiraKey,
      reviewStatus: 'draft',
      source: 'description-fallback',
      steps: [],
      expected: criteria.found ? criteria.sectionText : issue.descriptionText.trim(),
      automation: null,
      note: criteria.found
        ? 'Acceptance criteria heading found but no bullets. Split this text into cases.'
        : 'No "Acceptance criteria" section found. Split the description into cases.'
    }
  ];
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes('--force');
  const jiraKey = args.find((arg) => !arg.startsWith('--'));

  if (!jiraKey || !JIRA_KEY_PATTERN.test(jiraKey)) {
    console.error('Usage: npm run jira:pull -- KAN-6 [--force]');
    process.exit(1);
  }

  const draftsDir = path.join(CASES_DIR, 'drafts');
  const draftFile = path.join(draftsDir, `${jiraKey}.json`);
  if (fs.existsSync(draftFile) && !force) {
    console.error(`${path.relative(process.cwd(), draftFile)} already exists. Re-run with --force to replace it.`);
    process.exit(1);
  }

  const gateway = getJiraGateway();
  const issue = await gateway.getIssue(jiraKey);
  const cases = draftCasesFrom(issue);

  fs.mkdirSync(draftsDir, { recursive: true });
  fs.writeFileSync(
    draftFile,
    `${JSON.stringify(
      {
        jiraKey,
        summary: issue.summary,
        pulledAt: new Date().toISOString(),
        note: 'Drafts only. Review, set type and priority, then move each case into cases/ with reviewStatus "approved".',
        cases
      },
      null,
      2
    )}\n`
  );

  console.log(`Wrote ${cases.length} draft case(s) for ${jiraKey} to cases/drafts/${jiraKey}.json`);
  console.log('Next: review the drafts, move approved cases into cases/web or cases/manual, and link automated ones in their spec.');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
