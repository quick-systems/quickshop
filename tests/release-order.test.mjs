import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { test } from 'node:test';

const NEEDED = '20261222200000_quickshop_expansion';

test('the release checks say which quickpay migrations must be applied before this version is deployed', async () => {
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const section = readme.slice(readme.indexOf('## Release checks'));
  assert.ok(section.startsWith('## Release checks'));
  const named = section.indexOf(NEEDED);
  assert.ok(named > 0, 'README release checks must name the last migration this build needs');
  assert.ok(named < section.indexOf('npm run build'), 'the migration step comes before the build and deploy');
  assert.match(section, /migrate\.mjs --status/);
  const quickpay = new URL(`../../quickpay/prisma/migrations/${NEEDED}/migration.sql`, import.meta.url);
  const found = await stat(quickpay).then((s) => s.isFile(), () => null);
  if (found !== null) assert.equal(found, true);
});
