import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const plansPage = await readFile(new URL('./plans.astro', import.meta.url), 'utf8');

test('plan create and edit forms configure a product image quota of one to five', () => {
  const imageLimitInputs = [...plansPage.matchAll(/name="max_images_per_product"[^>]*type="number"[^>]*min="1"[^>]*max="5"/g)];

  assert.equal(imageLimitInputs.length, 2);
  assert.match(plansPage, /value="1" required/);
  assert.match(plansPage, /value=\{plan\.max_images_per_product\} required/);
});
