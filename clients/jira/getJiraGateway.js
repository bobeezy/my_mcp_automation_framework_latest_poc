const { PlainJiraClient } = require('./PlainJiraClient');

const IMPLEMENTED_PROVIDERS = ['plain'];
const REQUIRED_VARS = ['JIRA_BASE_URL', 'JIRA_EMAIL', 'JIRA_API_TOKEN'];

// Scripts talk to Jira only through this gateway, so another tracker can be added later
// without touching the scripts. Each gateway exposes getIssue(key) and addComment(key, text).
function getJiraGateway(env = process.env) {
  const provider = String(env.JIRA_PROVIDER || 'plain').toLowerCase();
  if (!IMPLEMENTED_PROVIDERS.includes(provider)) {
    throw new Error(`JIRA_PROVIDER=${provider} is not implemented. Supported: ${IMPLEMENTED_PROVIDERS.join(', ')}.`);
  }

  const missing = REQUIRED_VARS.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing ${missing.join(', ')}. Set them in data/credentials/.env.credentials.`);
  }

  return new PlainJiraClient({
    baseUrl: env.JIRA_BASE_URL,
    email: env.JIRA_EMAIL,
    apiToken: env.JIRA_API_TOKEN
  });
}

module.exports = { getJiraGateway };
