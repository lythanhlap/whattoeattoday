// Applies migrations to the isolated test database before the test suite runs.
// Run with the test env files loaded, e.g. `node --env-file=.env.example --env-file=test.env scripts/prepare-test-db.mjs`.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { assertTestDatabase } from '../src/config/testDatabase.js';

assertTestDatabase(process.env.DATABASE_URL);
const require = createRequire(import.meta.url);
const prismaCli = require.resolve('prisma/build/index.js');
execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], { stdio: 'inherit', env: process.env });
