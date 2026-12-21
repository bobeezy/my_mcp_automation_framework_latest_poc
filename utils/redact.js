// Shared redaction rules. Used by the API reporter (request/response attachments),
// the run manifest reporter and the Jira/BrowserStack scripts so secrets never reach
// attachments, manifests or Jira comments.

const SENSITIVE_KEY_PARTS = [
  'password',
  'token',
  'authorization',
  'cookie',
  'set-cookie',
  'secret',
  'session',
  'apikey',
  'api-key'
];

function getSensitiveValues() {
  return [
    process.env.WEB_LOGIN_USERNAME,
    process.env.WEB_LOGIN_PASSWORD,
    process.env.API_LOGIN_USERNAME,
    process.env.API_LOGIN_PASSWORD,
    process.env.JIRA_API_TOKEN,
    process.env.BROWSERSTACK_ACCESS_KEY
  ].filter(Boolean);
}

function shouldRedactKey(key) {
  const keyLower = String(key).toLowerCase();
  return SENSITIVE_KEY_PARTS.some((part) => keyLower.includes(part));
}

function redactTokenLikeStrings(value) {
  if (typeof value !== 'string') return value;

  let output = value;
  output = output.replace(/bearer\s+[a-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
  output = output.replace(/\beyJ[A-Za-z0-9._-]+\b/g, '[REDACTED_JWT]');
  return output;
}

function sanitizeValue(value, sensitiveValues, parentKey = '') {
  if (shouldRedactKey(parentKey)) {
    return '[REDACTED]';
  }

  if (typeof value === 'string') {
    let sanitized = redactTokenLikeStrings(value);
    for (const secret of sensitiveValues) {
      sanitized = sanitized.split(secret).join('[REDACTED]');
    }
    return sanitized;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, sensitiveValues, parentKey));
  }

  if (value && typeof value === 'object') {
    const output = {};
    for (const [key, nested] of Object.entries(value)) {
      output[key] = sanitizeValue(nested, sensitiveValues, key);
    }
    return output;
  }

  return value;
}

// Plain-text variant for error messages and Jira/manifest free text.
function redactText(value) {
  if (value === null || value === undefined) return value;
  let output = redactTokenLikeStrings(String(value));
  for (const secret of getSensitiveValues()) {
    output = output.split(secret).join('[REDACTED]');
  }
  return output;
}

module.exports = {
  getSensitiveValues,
  shouldRedactKey,
  redactTokenLikeStrings,
  sanitizeValue,
  redactText
};
