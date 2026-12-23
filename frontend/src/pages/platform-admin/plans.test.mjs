import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const plansPage = await readFile(new URL('./plans.astro', import.meta.url), 'utf8');
const plansAction = await readFile(new URL('../api/platform/plans.ts', import.meta.url), 'utf8');

test('plan create and edit forms allow any positive product image quota', () => {
  const imageLimitInputs = [...plansPage.matchAll(/<input[^>]*name="max_images_per_product"[^>]*>/g)].map((match) => match[0]);

  assert.equal(imageLimitInputs.length, 2);
  for (const input of imageLimitInputs) {
    assert.match(input, /type="number"/);
    assert.match(input, /min="1"/);
    assert.doesNotMatch(input, /\bmax="/);
  }
  assert.match(plansPage, /value="1" required/);
  assert.match(plansPage, /value=\{plan\.max_images_per_product\} required/);
});

test('plan create and edit forms include catalog-driven feature flag checkboxes', () => {
  const featureInputs = [...plansPage.matchAll(/name="feature_flags\[\]"/g)];

  assert.equal(featureInputs.length, 2);
  assert.match(plansPage, /PLAN_FEATURES\.map/);
  assert.match(plansAction, /PLAN_FEATURES/);
  assert.match(plansAction, /feature_flags/);
  assert.match(plansAction, /feature_flags\[\]/);
});
