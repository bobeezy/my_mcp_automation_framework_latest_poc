// BrowserStack helpers. Nothing here runs unless BROWSERSTACK_ENABLED=true.
// Dependency-free on purpose: playwright.config.js requires this file too.

const BROWSERSTACK_PROJECT = 'web-browserstack-chrome-win';
const BROWSERSTACK_SESSION_ATTACHMENT = 'browserstack-session.json';

function isBrowserStackEnabled(env = process.env) {
  return env.BROWSERSTACK_ENABLED === 'true';
}

// BrowserStack takes the Playwright connection as a websocket URL with the capabilities in the query string.
function buildBrowserStackWsEndpoint(env = process.env) {
  const username = env.BROWSERSTACK_USERNAME;
  const accessKey = env.BROWSERSTACK_ACCESS_KEY;
  if (!username || !accessKey) {
    throw new Error(
      'BROWSERSTACK_ENABLED=true needs BROWSERSTACK_USERNAME and BROWSERSTACK_ACCESS_KEY ' +
        'in data/credentials/.env.credentials.'
    );
  }

  const caps = {
    browser: 'chrome',
    browser_version: 'latest',
    os: 'Windows',
    os_version: '11',
    name: 'MCP web login regression',
    build: env.BROWSERSTACK_BUILD_NAME || 'my_mcp_automation_framework_latest_poc',
    'browserstack.username': username,
    'browserstack.accessKey': accessKey
  };

  return `wss://cdp.browserstack.com/playwright?caps=${encodeURIComponent(JSON.stringify(caps))}`;
}

// BrowserStack executor calls are sent as a string through page.evaluate.
async function runExecutor(page, payload) {
  const result = await page.evaluate(
    (_ignored) => undefined,
    `browserstack_executor: ${JSON.stringify(payload)}`
  );
  return result;
}

async function setSessionName(page, name) {
  await runExecutor(page, { action: 'setSessionName', arguments: { name } });
}

async function getSessionDetails(page) {
  const raw = await runExecutor(page, { action: 'getSessionDetails' });
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
}

module.exports = {
  BROWSERSTACK_PROJECT,
  BROWSERSTACK_SESSION_ATTACHMENT,
  isBrowserStackEnabled,
  buildBrowserStackWsEndpoint,
  setSessionName,
  getSessionDetails
};
