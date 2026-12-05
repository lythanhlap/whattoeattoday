// Tests create and delete rows, so they must never run against the development database
// (VIBECODING: "Test database không dùng chung với development database").
export function assertTestDatabase(databaseUrl) {
  let name = '';
  try {
    name = new URL(databaseUrl).pathname.replace(/^\//, '');
  } catch {
    name = '';
  }
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to run tests against database "${name || 'unknown'}": the test database name must end with "_test".`);
  }
  return name;
}
