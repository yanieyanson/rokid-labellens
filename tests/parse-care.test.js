import test from 'node:test';
import assert from 'node:assert/strict';
import { extractJsonObject, parseCareResponse } from '../lib/parse-care.js';
import { fixtureCareJson } from '../simulator/fixtures.js';

test('parses a clean JSON care response', () => {
  const parsed = parseCareResponse(fixtureCareJson('cotton-tee'));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.garmentName, 'navy cotton tee');
  assert.deepEqual(parsed.fibres, 'cotton');
  assert.equal(parsed.washSteps.length, 4);
  assert.match(parsed.dryCleanVerdict, /^Skip/);
});

test('extracts JSON from markdown fences and surrounding prose', () => {
  const raw = 'Here is the read:\n```json\n{"garmentName":"wool coat","fibres":["wool"],"symbols":["dry clean"],"uncertainSymbols":[],"washSteps":["Dry clean."],"stainTip":"Blot.","dryCleanVerdict":"Worth it. Structured wool.","speechSummary":"Dry clean the wool coat."}\n```\nThanks.';
  const extracted = extractJsonObject(raw);
  assert.equal(extracted.ok, true);
  const parsed = parseCareResponse(raw);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.garmentName, 'wool coat');
});

test('flags uncertain symbols instead of guessing', () => {
  const parsed = parseCareResponse({
    garmentName: 'cream knit sweater',
    fibres: ['wool', 'nylon'],
    symbols: ['hand wash'],
    uncertainSymbols: ['triangle bleach mark'],
    washSteps: ['Hand wash cool.'],
    stainTip: 'Blot.',
    dryCleanVerdict: 'Skip — wash at home. Cool hand wash.',
    speechSummary: 'Hand wash the sweater.',
  });
  assert.equal(parsed.ok, true);
  assert.match(parsed.uncertainSymbols[0], /check manually/i);
});

test('falls back when the model returns prose or broken JSON', () => {
  const parsed = parseCareResponse('The label looks like a cotton shirt maybe.');
  assert.equal(parsed.ok, false);
  assert.match(parsed.uncertainSymbols[0], /check manually/i);
  assert.match(parsed.speechSummary, /could not read/i);
  assert.ok(parsed.washSteps.length >= 1);
});

test('falls back on empty response', () => {
  const parsed = parseCareResponse('');
  assert.equal(parsed.ok, false);
  assert.equal(parsed.fibres, 'check manually');
});
