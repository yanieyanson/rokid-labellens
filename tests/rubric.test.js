import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBuy } from '../lib/rubric.js';
import { parseCareResponse } from '../lib/parse-care.js';
import { fixtureCareJson, getFixture } from '../simulator/fixtures.js';

function buyFromFixture(id) {
  const fixture = getFixture(id);
  const parsed = parseCareResponse(fixtureCareJson(id));
  return evaluateBuy({
    garmentName: parsed.garmentName,
    fibres: parsed.fibres,
    symbols: parsed.symbols,
    washSteps: parsed.washSteps,
    stainTip: parsed.stainTip,
    dryCleanVerdict: parsed.dryCleanVerdict,
    colour: parsed.colour || fixture.colour || '',
  });
}

test('polyester shirt is a Buy', () => {
  const result = buyFromFixture('poly-shirt');
  assert.equal(result.verdict, 'Buy');
  assert.ok(result.reason.length > 8);
});

test('silk dry-clean blouse is Think twice', () => {
  const result = buyFromFixture('silk-blouse');
  assert.equal(result.verdict, 'Think twice');
  assert.match(result.reason, /dry-clean|silk|stain/i);
  assert.equal(result.factors.maintenanceBurden.hit, true);
  assert.equal(result.factors.fabricFragility.hit, true);
});

test('viscose hand-wash dress is Think twice', () => {
  const result = buyFromFixture('viscose-dress');
  assert.equal(result.verdict, 'Think twice');
  assert.equal(result.factors.fabricFragility.hit, true);
});

test('unblended wool is treated as fragile', () => {
  const result = evaluateBuy({
    garmentName: 'black wool coat',
    fibres: 'wool',
    washSteps: ['Dry clean.'],
    symbols: ['dry clean'],
    stainTip: 'Brush off soil.',
    dryCleanVerdict: 'Worth it. Structured wool.',
  });
  assert.equal(result.factors.fabricFragility.hit, true);
  assert.equal(result.verdict, 'Think twice');
});

test('wool blend is not treated as unblended wool', () => {
  const result = evaluateBuy({
    garmentName: 'wool blend jumper',
    fibres: 'wool, nylon',
    washSteps: ['Machine wash cold.'],
    symbols: ['machine wash'],
    stainTip: 'Spot clean.',
    dryCleanVerdict: 'Skip — wash at home. Easy blend.',
    colour: 'navy',
  });
  assert.equal(result.factors.fabricFragility.hit, false);
});

test('white linen raises stain risk', () => {
  const result = buyFromFixture('linen-shirt');
  assert.equal(result.factors.stainRisk.hit, true);
  assert.equal(result.verdict, 'Think twice');
});
