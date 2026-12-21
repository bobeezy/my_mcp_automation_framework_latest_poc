const fs = require('fs');
const path = require('path');
const { ROOT } = require('../utils/caseStore');
const { newRunId, summarize, writeManifest } = require('../utils/runs');
const { redactText } = require('../utils/redact');
const { BROWSERSTACK_SESSION_ATTACHMENT } = require('../utils/browserStack');

function annotationValue(annotations, type) {
  const found = annotations.find((annotation) => annotation.type === type);
  return found ? found.description || null : null;
}

function readBrowserStackSessionUrl(attachments) {
  const attachment = attachments.find((item) => item.name === BROWSERSTACK_SESSION_ATTACHMENT && item.path);
  if (!attachment) return null;
  try {
    const details = JSON.parse(fs.readFileSync(attachment.path, 'utf8'));
    return details.browser_url || details.public_url || null;
  } catch {
    return null;
  }
}

// Writes runs/<runId>/manifest.json once the run ends.
// The manifest is the record that jira:report reads. Paths are relative to the repo.
class RunManifestReporter {
  constructor() {
    this.startedAt = new Date();
    this.runId = newRunId(this.startedAt);
    this.target = null;
    this.entries = [];
  }

  onBegin(config) {
    this.target = config.metadata?.webBaseUrl || null;
  }

  onTestEnd(test, result) {
    const attachments = result.attachments.map((item) => ({
      name: item.name,
      path: item.path ? path.relative(ROOT, item.path) : null,
      contentType: item.contentType
    }));
    const pathOf = (name) => attachments.find((item) => item.name === name)?.path ?? null;

    this.entries.push({
      caseId: annotationValue(result.annotations, 'case'),
      jiraKey: annotationValue(result.annotations, 'jiraKey'),
      reviewStatus: annotationValue(result.annotations, 'reviewStatus'),
      title: test.title,
      project: test.parent.project()?.name || 'unknown',
      status: result.status,
      retry: result.retry,
      durationMs: result.duration,
      evidence: {
        attachments: attachments.filter((item) => item.path && !['trace', 'video'].includes(item.name)),
        trace: pathOf('trace'),
        video: pathOf('video'),
        browserstackSessionUrl: readBrowserStackSessionUrl(result.attachments)
      },
      error: result.error?.message ? redactText(result.error.message) : null
    });
  }

  onEnd() {
    // A list-only or filtered-out run has no results. Writing it would make it the "latest run" for jira:report.
    if (this.entries.length === 0) return;

    const manifest = {
      runId: this.runId,
      createdAt: this.startedAt.toISOString(),
      kind: 'automated',
      target: this.target,
      summary: summarize(this.entries),
      tests: this.entries
    };
    const file = writeManifest(this.runId, manifest);
    console.log(`Run manifest written: ${path.relative(ROOT, file)}`);
  }
}

module.exports = RunManifestReporter;
