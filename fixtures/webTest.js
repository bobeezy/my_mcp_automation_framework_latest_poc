const { AsyncLocalStorage } = require('node:async_hooks');
const { test: base, expect: pwExpect } = require('@playwright/test');
const { WebHooks } = require('../hooks/WebHooks');

// Playwright 1.65 replaced the Jest expect bundle and dropped expect.hasAssertions().
// Count assertions made through this export and fail the test when a case asked for one.
const assertionScope = new AsyncLocalStorage();

function expect(actual, message) {
  const scope = assertionScope.getStore();
  if (scope) scope.count += 1;
  // The matcher is applied by the test. This wrapper only counts the call.
  // eslint-disable-next-line playwright/valid-expect
  return pwExpect(actual, message);
}

for (const key of Object.getOwnPropertyNames(pwExpect)) {
  if (key === 'length' || key === 'name' || key === 'prototype') continue;
  const descriptor = Object.getOwnPropertyDescriptor(pwExpect, key);
  if (descriptor) Object.defineProperty(expect, key, descriptor);
}

expect.hasAssertions = function hasAssertions() {
  const scope = assertionScope.getStore();
  if (scope) scope.required = true;
};

const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await assertionScope.run({ count: 0, required: false }, async () => {
      await use(page);
      const scope = assertionScope.getStore();
      if (scope?.required && scope.count === 0 && testInfo.status === testInfo.expectedStatus) {
        throw new Error('Expected at least one assertion to be called but received none.');
      }
    });
  }
});

WebHooks.register(test);

module.exports = {
  test,
  expect
};
