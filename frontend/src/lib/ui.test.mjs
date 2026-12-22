import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const uiSource = await readFile(new URL('./ui.ts', import.meta.url), 'utf8');
const globalStyles = await readFile(new URL('../styles/globals.css', import.meta.url), 'utf8');
const buttonPrimaryClass = uiSource.match(
  /export const buttonPrimaryClass =\s*'([^']+)';/,
)?.[1];
const buttonSmallDangerClass = uiSource.match(
  /export const buttonSmallDangerClass =\s*'([^']+)';/,
)?.[1];
const sharedButtonClasses = [
  ...uiSource.matchAll(
    /export const (button(?:Primary|Secondary|SmallPrimary|SmallSecondary|SmallDanger)Class)\s*=\s*'([^']+)';/g,
  ),
];

test('all enabled buttons animate on press and respect reduced motion', () => {
  assert.match(
    globalStyles,
    /@media \(prefers-reduced-motion: no-preference\)[\s\S]*button:enabled\s*\{[\s\S]*transition-property:[^;]*scale[\s\S]*button:enabled:active\s*\{[\s\S]*scale:\s*0\.98/,
  );
  assert.match(
    globalStyles,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*button:enabled\s*\{[\s\S]*transition:\s*none[\s\S]*button:enabled:active\s*\{[\s\S]*scale:\s*1/,
  );
});

test('primary buttons expose pointer and animated press feedback', () => {
  assert.ok(buttonPrimaryClass);
  assert.match(buttonPrimaryClass, /cursor-pointer/);
  assert.match(buttonPrimaryClass, /transition-\[background-color,scale\]/);
  assert.match(buttonPrimaryClass, /motion-safe:active:scale-\[0\.98\]/);
});

test('all shared button variants animate on press', () => {
  assert.equal(sharedButtonClasses.length, 5);

  for (const [, name, className] of sharedButtonClasses) {
    assert.match(className, /transition-\[[^\]]*scale[^\]]*\]/, name);
    assert.match(className, /motion-safe:active:scale-\[0\.98\]/, name);
    assert.match(className, /motion-reduce:transition-none/, name);
  }
});

test('small danger buttons use restrained destructive styling', () => {
  assert.ok(buttonSmallDangerClass);
  assert.match(buttonSmallDangerClass, /border-error\/20/);
  assert.match(buttonSmallDangerClass, /bg-error\/5/);
  assert.match(buttonSmallDangerClass, /text-error/);
  assert.match(buttonSmallDangerClass, /hover:bg-error\/10/);
});
