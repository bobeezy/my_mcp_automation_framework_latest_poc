const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CASES_DIR = path.join(ROOT, 'cases');
const DRAFTS_DIR_NAME = 'drafts';

const TYPES = ['automated', 'manual'];
const REVIEW_STATUSES = ['draft', 'approved'];
const PRIORITIES = ['P0', 'P1', 'P2'];
const CASE_ID_PATTERN = /^TC-[A-Z0-9]+(-[A-Z0-9]+)+$/;
const JIRA_KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/;

// Walks cases/ recursively. cases/drafts/ holds Jira pulls waiting for review, so it is skipped.
function walkJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === DRAFTS_DIR_NAME) continue;
      files.push(...walkJsonFiles(fullPath));
    } else if (entry.name.endsWith('.json')) {
      files.push(fullPath);
    }
  }
  return files;
}

function validateCase(caseData, file) {
  const problems = [];
  if (!CASE_ID_PATTERN.test(caseData.id || '')) problems.push('id must look like TC-WEB-LOGIN-001');
  if (!caseData.title) problems.push('title is required');
  if (!TYPES.includes(caseData.type)) problems.push(`type must be one of: ${TYPES.join(', ')}`);
  if (!PRIORITIES.includes(caseData.priority)) problems.push(`priority must be one of: ${PRIORITIES.join(', ')}`);
  if (!REVIEW_STATUSES.includes(caseData.reviewStatus)) {
    problems.push(`reviewStatus must be one of: ${REVIEW_STATUSES.join(', ')}`);
  }
  if (caseData.jiraKey && !JIRA_KEY_PATTERN.test(caseData.jiraKey)) problems.push('jiraKey must look like KAN-6');
  if (!Array.isArray(caseData.steps)) problems.push('steps must be an array');
  if (!caseData.expected) problems.push('expected is required');
  if (caseData.type === 'automated' && !(caseData.automation?.spec && caseData.automation?.title)) {
    problems.push('automated cases need automation.spec and automation.title');
  }
  if (problems.length > 0) {
    throw new Error(`${path.relative(ROOT, file)}: ${problems.join('; ')}`);
  }
}

function loadCases() {
  const byId = new Map();
  for (const file of walkJsonFiles(CASES_DIR)) {
    const caseData = JSON.parse(fs.readFileSync(file, 'utf8'));
    validateCase(caseData, file);
    if (byId.has(caseData.id)) {
      throw new Error(`Duplicate case id ${caseData.id} in ${path.relative(ROOT, file)}`);
    }
    byId.set(caseData.id, { ...caseData, file: path.relative(ROOT, file) });
  }
  return byId;
}

function findCase(caseId) {
  const found = loadCases().get(caseId);
  if (!found) {
    throw new Error(
      `Case ${caseId} not found under cases/. Add cases/<type>/${caseId}.json or fix the id passed to linkCase().`
    );
  }
  return found;
}

module.exports = {
  ROOT,
  CASES_DIR,
  TYPES,
  REVIEW_STATUSES,
  PRIORITIES,
  JIRA_KEY_PATTERN,
  loadCases,
  findCase,
  validateCase
};
