// Loads the same env file playwright.config.js uses, for the scripts in scripts/.
const path = require('path');
const { ROOT } = require('./caseStore');

require('dotenv').config({
  path: path.resolve(ROOT, process.env.ENV_FILE || 'data/credentials/.env.credentials'),
  quiet: true
});
