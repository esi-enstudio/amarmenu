import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

const sourceRoot = new URL('../', import.meta.url);
const formField = await readFile(new URL('./FormField.astro', import.meta.url), 'utf8');
const globalStyles = await readFile(new URL('../styles/globals.css', import.meta.url), 'utf8');
const staffPage = await readFile(new URL('../pages/dashboard/staff.astro', import.meta.url), 'utf8');

async function findAstroFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return findAstroFiles(path);
      return entry.name.endsWith('.astro') ? [path] : [];
    }),
  );

  return files.flat();
}

test('all frontend field labels use the shared FormField component', async () => {
  const files = await findAstroFiles(sourceRoot.pathname);
  const unsharedFields = [];

  for (const file of files) {
    if (file.endsWith('/components/FormField.astro')) continue;
    const source = await readFile(file, 'utf8');
    if (/<label\b/.test(source)) unsharedFields.push(file);
  }

  assert.deepEqual(unsharedFields, []);
});

test('staff role selectors use the shared field wrapper for their accessible label', () => {
  assert.match(
    staffPage,
    /<FormField\s+label=\{`\$\{t\('Role for'\)\} \$\{member\.user\?\.name \?\? t\('member'\)\}`\}\s+labelClass="sr-only"\s+class="inline-flex"\s*>\s*<select name="role" class=\{selectClass\}>/,
  );
});

test('invalid fields receive the shared error border', () => {
  assert.match(globalStyles, /\[aria-invalid="true"\]\s*\{\s*border-color:\s*var\(--color-error\)\s*!important;/);
  assert.match(globalStyles, /:user-invalid\s*\{\s*border-color:\s*var\(--color-error\)\s*!important;/);
});

test('novalidate forms mark invalid controls when submitted', () => {
  assert.match(formField, /form\.noValidate/);
  assert.match(formField, /setAttribute\(['"]aria-invalid['"],\s*['"]true['"]\)/);
});
