import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBuy, isLightColour, maintenanceBurden, stainRisk } from '../lib/rubric.js';
import { parseCareResponse } from '../lib/parse-care.js';
import { careHeadline, careGlance, buyHeadline } from '../lib/hud.js';
import { CARE_SYSTEM_PROMPT, BUY_SYSTEM_PROMPT } from '../lib/prompts.js';
import { fixtureCareJson, getFixture } from '../simulator/fixtures.js';

function readFixture(id) {
  return parseCareResponse(fixtureCareJson(id));
}

function buyFromFixture(id) {
  const fixture = getFixture(id);
  const parsed = readFixture(id);
  return {
    parsed,
    result: evaluateBuy({
      garmentName: parsed.garmentName,
      fibres: parsed.fibres,
      symbols: parsed.symbols,
      washSteps: parsed.washSteps,
      stainTip: parsed.stainTip,
      dryCleanVerdict: parsed.dryCleanVerdict,
      colour: parsed.colour || fixture.colour || '',
      uncertainSymbols: parsed.uncertainSymbols,
    }),
  };
}

test('Vince ivory cashmere: wash at home, Think twice for light colour and delicate knit', () => {
  const parsed = readFixture('vince-cashmere');
  assert.equal(parsed.ok, true);
  assert.match(parsed.fibres, /cashmere/i);
  assert.match(parsed.dryCleanVerdict, /^Skip — wash at home/);
  assert.equal(careHeadline(parsed), 'HAND WASH COLD');
  assert.match(careGlance(parsed).fibresLine, /^Fibres:/);
  assert.match(parsed.stainTip, /spot-clean|cleaner/i);

  const { result } = buyFromFixture('vince-cashmere');
  assert.equal(result.verdict, 'Think twice');
  assert.equal(buyHeadline(result.verdict), 'THINK TWICE');
  assert.equal(result.factors.maintenanceBurden.hit, false);
  assert.equal(result.factors.fabricFragility.hit, true);
  assert.equal(result.factors.stainRisk.hit, true);
  assert.equal(isLightColour(parsed.colour), true);
  assert.equal(result.impact.grade, 'B');
  assert.equal(result.impact.careLevel, 'Gentle at home');
});

test('navy unlined cashmere dry-clean tag is Buy with home-care guidance', () => {
  const parsed = readFixture('navy-cashmere');
  assert.equal(parsed.ok, true);
  assert.match(parsed.dryCleanVerdict, /^Skip — wash at home/);
  assert.match(parsed.washSteps.join(' '), /5–10 wears|5-10 wears/);
  assert.equal(careHeadline(parsed), 'HAND WASH COLD');

  const { result } = buyFromFixture('navy-cashmere');
  assert.equal(result.verdict, 'Buy');
  assert.equal(buyHeadline(result.verdict), 'BUY');
  assert.equal(result.factors.maintenanceBurden.hit, false);
  assert.equal(result.impact.grade, 'B');
  assert.equal(result.impact.careLevel, 'Gentle at home');
  assert.match(result.reason, /Safe to hand wash cold at home every 5–10 wears/);
});

test('Lafayette 148 silk: dry clean, Think twice, capitalized Silk reason', () => {
  const parsed = readFixture('lafayette-silk');
  assert.equal(parsed.ok, true);
  assert.match(parsed.dryCleanVerdict, /^Worth it/);
  assert.equal(careHeadline(parsed), 'DRY CLEAN ONLY');
  assert.equal(maintenanceBurden({
    fibres: parsed.fibres,
    washSteps: parsed.washSteps,
    dryCleanVerdict: parsed.dryCleanVerdict,
  }).hit, true);

  const { result } = buyFromFixture('lafayette-silk');
  assert.equal(result.verdict, 'Think twice');
  assert.equal(result.factors.maintenanceBurden.hit, true);
  assert.equal(result.factors.fabricFragility.hit, true);
  assert.equal(result.factors.stainRisk.hit, true);
  assert.equal(result.impact.grade, 'B');
  assert.equal(result.impact.careLevel, 'Dry clean');
  assert.match(result.reason, /Great natural fabric, but dry clean only/);
});

test("Levi's 501 jeans: wash at home, check JIS symbols, Buy with ordinary factors", () => {
  const parsed = readFixture('levis-501');
  assert.equal(parsed.ok, true);
  assert.match(parsed.dryCleanVerdict, /^Skip — wash at home/);
  assert.ok(parsed.uncertainSymbols.some((item) => /check manually/i.test(item)));
  assert.equal(careHeadline(parsed), 'MACHINE WASH COLD');
  assert.match(careGlance(parsed).checkLine, /^Check manually:/);

  const { result } = buyFromFixture('levis-501');
  assert.equal(result.verdict, 'Buy');
  assert.equal(buyHeadline(result.verdict), 'BUY');
  assert.equal(result.factors.maintenanceBurden.hit, false);
  assert.equal(result.factors.fabricFragility.hit, false);
  assert.equal(result.factors.stainRisk.hit, false);
  assert.equal(result.impact.grade, 'B');
  assert.equal(result.impact.careLevel, 'Easy');
});

test('Kal Rieman plaid blazer: dry clean, Think twice, not a light colour', () => {
  const parsed = readFixture('kal-rieman-blazer');
  assert.equal(parsed.ok, true);
  assert.match(parsed.dryCleanVerdict, /^Worth it/);
  assert.equal(careHeadline(parsed), 'DRY CLEAN ONLY');
  assert.equal(isLightColour('black and white plaid'), false);
  assert.equal(isLightColour(parsed.colour), false);

  const { result } = buyFromFixture('kal-rieman-blazer');
  assert.equal(result.verdict, 'Think twice');
  assert.equal(result.factors.maintenanceBurden.hit, true);
  assert.equal(result.factors.fabricFragility.hit, true);
  assert.equal(isLightColour(parsed.colour), false);
  assert.doesNotMatch(result.factors.stainRisk.reason, /light colour/);
  assert.ok(result.impact.grade === 'B' || result.impact.grade === 'C');
  assert.equal(result.impact.careLevel, 'Dry clean');
});

test('Gallery suede leather jacket: specialist clean, Think twice, never Buy', () => {
  const parsed = readFixture('gallery-suede');
  assert.equal(parsed.ok, true);
  assert.match(parsed.dryCleanVerdict, /^Worth it/);
  assert.equal(careHeadline(parsed), 'DRY CLEAN ONLY');
  assert.equal(maintenanceBurden({
    garmentName: parsed.garmentName,
    fibres: parsed.fibres,
    washSteps: parsed.washSteps,
    dryCleanVerdict: parsed.dryCleanVerdict,
  }).hit, true);

  const { result } = buyFromFixture('gallery-suede');
  assert.equal(result.verdict, 'Think twice');
  assert.notEqual(result.verdict, 'Buy');
  assert.equal(result.factors.maintenanceBurden.hit, true);
  assert.equal(result.factors.fabricFragility.hit, true);
  assert.equal(result.factors.stainRisk.hit, true);
  assert.equal(result.impact.grade, 'E');
  assert.equal(result.impact.label, 'Leather (high eco cost)');
  assert.equal(result.impact.careLevel, 'Specialist');
});

test('two-sided See reverse for care asks to flip the tag', () => {
  const parsed = readFixture('lafayette-silk-front');
  assert.equal(parsed.needsCareFlip, true);
  assert.match(parsed.washSteps[0], /Flip the tag and scan the back for care instructions/);
  assert.match(parsed.speechSummary, /Flip the tag and scan the back for care instructions/);
  assert.equal(careHeadline(parsed), 'FLIP THE TAG');
  assert.match(CARE_SYSTEM_PROMPT, /Flip the tag and scan the back for care instructions/);
  assert.match(BUY_SYSTEM_PROMPT, /See reverse for care/);
  assert.match(CARE_SYSTEM_PROMPT, /Trust printed text first; mark unclear or legacy regional symbols as check manually/);
});

test('prompts include fabric-specific stain playbook and cashmere home-care override', () => {
  assert.match(CARE_SYSTEM_PROMPT, /kitchen cornstarch for 20 min/);
  assert.match(CARE_SYSTEM_PROMPT, /never pour plain water on a spot/i);
  assert.match(CARE_SYSTEM_PROMPT, /never use water/i);
  assert.match(CARE_SYSTEM_PROMPT, /Wash denim inside out in cold water/);
  assert.match(CARE_SYSTEM_PROMPT, /Skip — wash at home/);
  assert.match(CARE_SYSTEM_PROMPT, /unlined 100% cashmere or merino knits/i);
  assert.match(CARE_SYSTEM_PROMPT, /baby shampoo or wool wash/);
  assert.match(CARE_SYSTEM_PROMPT, /everyday people, not laundry experts/);
  assert.match(CARE_SYSTEM_PROMPT, /dedicated stain remover/);
  assert.match(CARE_SYSTEM_PROMPT, /drop it at a cleaner/);
  assert.match(CARE_SYSTEM_PROMPT, /Do not use jargon such as pH-neutral/);
  assert.match(BUY_SYSTEM_PROMPT, /structured or tailored blazers/);
});

test('negated home-wash phrases do not cancel dry-clean-only burden', () => {
  const result = maintenanceBurden({
    fibres: 'silk',
    washSteps: ['Dry clean only.', 'Do not wash at home.', 'Never machine wash.'],
    dryCleanVerdict: 'Worth it. Dry clean only.',
  });
  assert.equal(result.hit, true);
});

test('100% PL polyester top is Grade D Think twice with Easy care', () => {
  const parsed = readFixture('zara-pl-top');
  assert.match(parsed.fibres, /polyester/i);
  const { result } = buyFromFixture('zara-pl-top');
  assert.equal(result.verdict, 'Think twice');
  assert.equal(result.impact.grade, 'D');
  assert.equal(result.impact.label, 'Plastic fibre');
  assert.equal(result.impact.careLevel, 'Easy');
  assert.match(result.reason, /Easy to wash, but virgin plastic fibre/);
});

test('100% linen shirt is Grade A Buy, Easy care, and wrinkles easily', () => {
  const parsed = readFixture('navy-linen');
  const { result } = buyFromFixture('navy-linen');
  assert.equal(result.verdict, 'Buy');
  assert.equal(result.impact.grade, 'A');
  assert.equal(result.impact.label, 'Eco natural');
  assert.equal(result.impact.careLevel, 'Easy');
  assert.equal(result.wrinklesEasily, true);
  assert.equal(result.impact.wrinklesEasily, true);
  assert.match(`${result.reason} ${result.impact.careLine}`, /Wrinkles easily|wrinkles fast/i);
});

test('generic fade or stain wording does not raise stain risk on cotton jeans', () => {
  const result = stainRisk({
    fibres: '100% cotton',
    colour: 'stonewash blue',
    stainTip: 'This denim can fade. Treat a stain with cool water.',
    washSteps: ['Machine wash cold.'],
  });
  assert.equal(result.hit, false);
});
