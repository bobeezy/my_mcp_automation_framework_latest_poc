// @ts-check
const { defineConfig } = require('@playwright/test');
require('dotenv').config({
  path: process.env.ENV_FILE || 'data/credentials/.env.credentials'
});

const {
  BROWSERSTACK_PROJECT,
  isBrowserStackEnabled,
  buildBrowserStackWsEndpoint
} = require('./utils/browserStack');

const WEB_BASE_URL = process.env.WEB_BASE_URL || 'https://the-internet.herokuapp.com';
const API_BASE_URL = process.env.API_BASE_URL || 'https://dummyjson.com';

// BrowserStack is opt-in. npm test, test:web and test:api never start it.
const browserStackProjects = isBrowserStackEnabled()
  ? [
      {
        name: BROWSERSTACK_PROJECT,
        testDir: './tests/web',
        use: {
          browserName: 'chromium',
          baseURL: WEB_BASE_URL,
          connectOptions: {
            wsEndpoint: buildBrowserStackWsEndpoint(),
            timeout: 60_000
          }
        }
      }
    ]
  : [];

module.exports = defineConfig({
  testDir: './tests',
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['allure-playwright', { detail: true, suiteTitle: false }],
    ['./reporters/runManifestReporter.js']
  ],
  use: {
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  metadata: {
    webBaseUrl: WEB_BASE_URL,
    apiBaseUrl: API_BASE_URL
  },
  projects: [
    {
      name: 'web-chromium',
      testDir: './tests/web',
      use: {
        browserName: 'chromium',
        baseURL: WEB_BASE_URL
      }
    },
    {
      name: 'web-firefox',
      testDir: './tests/web',
      use: {
        browserName: 'firefox',
        baseURL: WEB_BASE_URL
      }
    },
    {
      name: 'api',
      testDir: './tests/api',
      use: {
        baseURL: API_BASE_URL
      }
    },
    ...browserStackProjects
  ]
});
