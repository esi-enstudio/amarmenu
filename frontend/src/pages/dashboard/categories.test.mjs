import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const categoriesPage = await readFile(new URL('./categories.astro', import.meta.url), 'utf8');
const addCategoryForm = categoriesPage.match(
  /<form method="post" action="\/api\/menu\/action" class="mt-4 grid gap-3 md:grid-cols-4">([\s\S]*?)<\/form>/,
)?.[1];

test('Add Category action sits in its own final full-width row', () => {
  assert.ok(addCategoryForm, 'the create-category form should exist');

  const buttonPosition = addCategoryForm.lastIndexOf('<button');
  const rowStart = addCategoryForm.lastIndexOf('<div', buttonPosition);
  const rowEnd = addCategoryForm.indexOf('</div>', buttonPosition) + '</div>'.length;
  const actionRow = addCategoryForm.slice(rowStart, rowEnd);

  assert.match(actionRow, /md:col-span-4/);
  assert.equal(addCategoryForm.slice(rowEnd).trim(), '');
});

test('Add product links to the product creation page with the selected restaurant', () => {
  assert.match(
    categoriesPage,
    /const addProductHref = `\/dashboard\/products\/new\$\{restaurantQuery\}`;/,
  );
  assert.match(
    categoriesPage,
    /<a href=\{addProductHref\} class=\{buttonPrimaryClass\}>\{t\('＋ Add product'\)\}<\/a>/,
  );
});
