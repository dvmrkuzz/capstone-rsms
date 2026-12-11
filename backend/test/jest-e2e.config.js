// Jest configuration for the HTTP integration tests (npm run test:e2e).
// See ../jest.config.js for why tsconfig.spec.json is used.
const path = require('path');
const tsconfig = path.join(__dirname, '..', 'tsconfig.spec.json');

/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testEnvironment: 'node',
  testRegex: '.e2e-spec.ts$',
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig }],
  },
};
