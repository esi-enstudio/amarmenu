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

test('category list uses server cursor pagination and a summary count', () => {
  assert.match(categoriesPage, /parseCursorMeta/);
  assert.match(categoriesPage, /const params = new URLSearchParams\(\{ per_page: '10' \}\);/);
  assert.match(categoriesPage, /if \(cursor\) params\.set\('cursor', cursor\);/);
  assert.match(categoriesPage, /\/menu-categories\/summary/);
  assert.match(categoriesPage, /categorySummary\.category_count/);
  assert.match(categoriesPage, /value=\{nextSortOrder\}/);
  assert.match(categoriesPage, /<CursorPagination/);
  assert.match(categoriesPage, /ariaLabel="Categories pagination"/);
  assert.doesNotMatch(categoriesPage, /const sorted = \[\.\.\.categories\]/);
  assert.doesNotMatch(categoriesPage, /sorted\.map/);
});

test('category deletion uses the shared confirmation modal', () => {
  assert.match(categoriesPage, /data-confirm-title=\{t\('Delete category'\)\}/);
  assert.match(categoriesPage, /data-confirm=\{`\$\{t\('Delete'\)\} \$\{category\.name\}\? \$\{t\('This action cannot be undone\.'\)\}`\}/);
  assert.match(categoriesPage, /data-confirm-label=\{t\('Delete'\)\}/);
  assert.match(categoriesPage, /data-confirm-tone="danger"/);
  assert.doesNotMatch(categoriesPage, /onsubmit=.*confirm/);
});
