// Jest configuration for the backend unit tests (npm test).
//
// The npm workspace hoists TypeScript 6 (used by the Vite frontends) to the
// repository root, and ts-jest picks it up from there. TypeScript 6 rejects
// two settings in tsconfig.json (implicit rootDir, baseUrl), so the tests
// compile with tsconfig.spec.json, which sets them explicitly.
// <rootDir> is src/, so the spec tsconfig sits one level up.
const tsconfig = '<rootDir>/../tsconfig.spec.json';

/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': ['ts-jest', { tsconfig }],
  },
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};
