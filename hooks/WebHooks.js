const {
  BROWSERSTACK_PROJECT,
  BROWSERSTACK_SESSION_ATTACHMENT,
  setSessionName,
  getSessionDetails
} = require('../utils/browserStack');
const { redactText } = require('../utils/redact');

class WebHooks {
  static async redactCredentialFields(page) {
    await page.evaluate(() => {
      const doc = globalThis.document;
      const credentialSelectors = [
        '#username',
        'input[name="username"]',
        'input[type="email"]',
        '#password',
        'input[name="password"]',
        'input[type="password"]'
      ];

      for (const selector of credentialSelectors) {
        const element = doc.querySelector(selector);
        if (!element || typeof element.value !== 'string') continue;
        element.value = '[REDACTED]';
      }
    });
  }

  static isBrowserStackProject(testInfo) {
    return testInfo.project.name === BROWSERSTACK_PROJECT;
  }

  static async attachBrowserStackSession(page, testInfo) {
    try {
      const details = await getSessionDetails(page);
      await testInfo.attach(BROWSERSTACK_SESSION_ATTACHMENT, {
        body: Buffer.from(JSON.stringify(details, null, 2)),
        contentType: 'application/json'
      });
    } catch (error) {
      // A session lookup problem must not fail a functional result, so it is recorded instead.
      await testInfo.attach('browserstack-session-error.json', {
        body: Buffer.from(JSON.stringify({ error: redactText(error.message) }, null, 2)),
        contentType: 'application/json'
      });
    }
  }

  static register(test) {
    test.beforeEach(async ({ page }, testInfo) => {
      if (!WebHooks.isBrowserStackProject(testInfo)) return;
      try {
        await setSessionName(page, testInfo.title);
      } catch {
        // Naming the session is cosmetic. The test still runs without it.
      }
    });

    test.afterEach(async ({ page }, testInfo) => {
      await WebHooks.redactCredentialFields(page);

      const finalStepScreenshot = await page.screenshot({ fullPage: true });
      await testInfo.attach('web-last-step.png', {
        body: finalStepScreenshot,
        contentType: 'image/png'
      });

      if (testInfo.status !== testInfo.expectedStatus) {
        const failureScreenshot = await page.screenshot({ fullPage: true });
        await testInfo.attach('web-failure-point.png', {
          body: failureScreenshot,
          contentType: 'image/png'
        });

        const failureSummary = {
          title: testInfo.title,
          status: testInfo.status,
          expectedStatus: testInfo.expectedStatus,
          error: testInfo.error?.message || 'No error message available'
        };

        await testInfo.attach('web-failure-details.json', {
          body: Buffer.from(JSON.stringify(failureSummary, null, 2)),
          contentType: 'application/json'
        });
      }

      if (WebHooks.isBrowserStackProject(testInfo)) {
        await WebHooks.attachBrowserStackSession(page, testInfo);
      }
    });
  }
}

module.exports = { WebHooks };
