const { adfToText, textToAdf } = require('../../utils/jiraText');
const { redactText } = require('../../utils/redact');

// Plain Jira Cloud REST API v3 client. Uses the same env values the README already documents.
class PlainJiraClient {
  constructor({ baseUrl, email, apiToken, fetchImpl = globalThis.fetch }) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.fetchImpl = fetchImpl;
    this.authHeader = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`;
  }

  async request(method, pathname, body) {
    const response = await this.fetchImpl(`${this.baseUrl}${pathname}`, {
      method,
      headers: {
        Authorization: this.authHeader,
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Jira ${method} ${pathname} failed with HTTP ${response.status}: ${redactText(text).slice(0, 300)}`);
    }

    return response.status === 204 ? null : response.json();
  }

  async getIssue(key) {
    const data = await this.request(
      'GET',
      `/rest/api/3/issue/${encodeURIComponent(key)}?fields=summary,description`
    );
    return {
      key: data.key,
      summary: data.fields.summary || '',
      descriptionText: adfToText(data.fields.description)
    };
  }

  async addComment(key, text) {
    return this.request('POST', `/rest/api/3/issue/${encodeURIComponent(key)}/comment`, {
      body: textToAdf(text)
    });
  }
}

module.exports = { PlainJiraClient };
