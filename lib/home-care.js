const CASHMERE_OR_MERINO = /\b(cashmere|merino)\b/i;
const KNIT_MARKERS = /\b(sweater|jumper|crewneck|cardigan|pullover|knit|turtleneck|rollneck)\b/i;
const BLOCKED_CONSTRUCTION = /\b(lined|lining|blazer|coat|jacket|structured|tailored|embellish(?:ed|ment)?|bead(?:ed|s)?|sequin|vintage|acetate|bemberg|suede|leather|shearling|scarf)\b/i;
const GENERIC_STAIN = /blot|cold water|follow the wash steps|marks easily|treat a stain|spot clean/i;

export const HOME_CARE_BUY_REASON = 'Safe to hand wash cold at home every 5–10 wears.';

export const HOME_CARE_WASH_STEPS = [
  'Hand wash cold. Air flat 24h; wash every 5–10 wears.',
  'Spot-clean small marks instead of a full wash.',
  'Cold soak under 30C for 10–15 min with baby shampoo or wool wash.',
  'Never rub, wring, or use enzyme stain sprays or fabric softener.',
  'Towel-roll press, then dry flat.',
];

export const HOME_CARE_VERDICT = 'Skip — wash at home. Gentle cold care keeps this unlined knit softer than dry cleaning.';

function textOf(input = {}) {
  return [
    input.garmentName,
    input.fibres,
    input.colour,
    input.stainTip,
    input.dryCleanVerdict,
    input.speechSummary,
    ...(input.symbols || []),
    ...(input.washSteps || []),
  ].filter(Boolean).join(' ');
}

export function isUnlinedCashmereMerinoKnit(input = {}) {
  const fibres = String(input.fibres || '');
  const text = textOf(input);
  if (!CASHMERE_OR_MERINO.test(fibres) && !CASHMERE_OR_MERINO.test(text)) {
    return false;
  }
  if (BLOCKED_CONSTRUCTION.test(text)) {
    return false;
  }
  const hundredPercent = /\b100%\s*(cashmere|merino)\b/i.test(fibres) || /\b100%\s*(cashmere|merino)\b/i.test(text);
  const knit = KNIT_MARKERS.test(text);
  return hundredPercent || knit;
}

export function defaultStainTip(input = {}) {
  const text = textOf(input);
  if (/\b(suede|leather|shearling)\b/i.test(text)) {
    return 'Never use water. For wet stains, use a suede cleaner.';
  }
  if (/\bsilk\b/i.test(text)) {
    return 'Never pour water on silk. If a ring sets, take it to a cleaner.';
  }
  if (/\b(cashmere|wool|merino)\b/i.test(text)) {
    return 'Spot-clean small marks. If it looks set, take it to a cleaner.';
  }
  if (/\b(denim|jean|cotton)\b/i.test(text)) {
    return 'Wash denim inside out in cold water.';
  }
  return 'Blot, do not rub. Check the label before treating a stain.';
}

export function applyHomeCareOverride(parsed = {}) {
  if (!parsed || parsed.needsCareFlip) {
    return parsed;
  }
  const next = { ...parsed };
  if (!next.stainTip || GENERIC_STAIN.test(next.stainTip)) {
    next.stainTip = defaultStainTip(next);
  }
  if (!isUnlinedCashmereMerinoKnit(next)) {
    return next;
  }
  next.washSteps = HOME_CARE_WASH_STEPS.slice();
  next.dryCleanVerdict = HOME_CARE_VERDICT;
  next.speechSummary = `${next.garmentName || 'This knit'}. Skip dry cleaning. Hand wash cold every 5–10 wears, then dry flat.`;
  next.homeCareOverride = true;
  return next;
}
