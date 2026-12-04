import test from 'node:test';
import assert from 'node:assert/strict';
import { getLocationRegex, getSkillRegex } from '../lib/fundiSearchMatching.ts';

test('service category matches its exact category names and aliases only', () => {
  const electrical = getSkillRegex('Electrical');

  assert.equal(electrical.test('Electrical'), true);
  assert.equal(electrical.test('Electrician'), true);
  assert.equal(electrical.test('Electrical Engineering'), false);
  assert.equal(electrical.test('Plumbing'), false);
});

test('location matches the requested city, not a different nearby area', () => {
  const nairobi = getLocationRegex('Nairobi');

  assert.equal(nairobi.test('Nairobi'), true);
  assert.equal(nairobi.test('nairobi'), true);
  assert.equal(nairobi.test('Nairobi, Kenya'), true);
  assert.equal(nairobi.test('Nairobi County'), true);
  assert.equal(nairobi.test('Nairobi West'), false);
  assert.equal(nairobi.test('Kisumu'), false);
});

test('search terms are treated as literal text', () => {
  const location = getLocationRegex('Nairobi.*');

  assert.equal(location.test('Nairobi.*'), true);
  assert.equal(location.test('Nairobi West'), false);
});
