import { HOME_CARE_BUY_REASON, isUnlinedCashmereMerinoKnit } from './home-care.js';

const FRAGILE_FIBRES = [
  { id: 'silk', pattern: /\bsilk\b/i, label: 'silk' },
  { id: 'cashmere', pattern: /\bcashmere\b/i, label: 'cashmere' },
  { id: 'merino', pattern: /\bmerino\b/i, label: 'merino' },
  { id: 'mohair', pattern: /\bmohair\b/i, label: 'mohair' },
  { id: 'alpaca', pattern: /\balpaca\b/i, label: 'alpaca' },
  { id: 'angora', pattern: /\bangora\b/i, label: 'angora' },
  { id: 'viscose', pattern: /\b(viscose|rayon)\b/i, label: 'viscose' },
  { id: 'cupro', pattern: /\bcupro\b/i, label: 'cupro' },
  { id: 'bemberg', pattern: /\bbemberg\b/i, label: 'Bemberg' },
  { id: 'acetate', pattern: /\bacetate\b/i, label: 'acetate' },
  { id: 'leather', pattern: /\bleather\b/i, label: 'leather' },
  { id: 'suede', pattern: /\bsuede\b/i, label: 'suede' },
  { id: 'shearling', pattern: /\bshearling\b/i, label: 'shearling' },
  { id: 'wool', pattern: /\bwool\b/i, label: 'wool' },
];

const BLEND_MARKERS = /\b(polyester|nylon|acrylic|elastane|spandex|cotton|linen)\b/i;
const LIGHT_COLOURS = /\b(white|cream|ivory|ecru|light|pale|beige)\b/i;
const DARK_MULTI_COLOUR = /\b((black|navy|dark|charcoal)\s*(and|&|\/)\s*white|dark plaid|black and white plaid|navy and white)\b/i;
const HIGH_STAIN_CUES = /water ring|water spot|colou?r transfer|permanent stain|\bsuede\b|\bsilk\b|delicate fibre|delicate fiber|light colou?r/i;
const SPECIALIST_CLEAN = /leather specialist|specialist clean|professional(?:ly)? dry[\s-]?clean/i;

function blob(input) {
  const parts = [
    input.garmentName,
    input.fibres,
    input.colour,
    input.stainTip,
    input.dryCleanVerdict,
    ...(input.symbols || []),
    ...(input.washSteps || []),
    ...(input.uncertainSymbols || []),
  ];
  return parts.filter(Boolean).join(' \n ');
}

export function capitalizeSentence(text) {
  const value = String(text || '').trim();
  if (!value) {
    return '';
  }
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function stripNegatedCare(text) {
  return String(text || '')
    .replace(/\b(?:do not|don't|dont|never|avoid)\b[^.!?\n]*/gi, ' ')
    .replace(/\bno\s+[^.!?\n]*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isLightColour(colour) {
  const value = String(colour || '').trim();
  if (!value) {
    return false;
  }
  if (DARK_MULTI_COLOUR.test(value)) {
    return false;
  }
  if (/\b(black|navy|dark|charcoal)\b/i.test(value) && /\b(white|cream|ivory)\b/i.test(value)) {
    return false;
  }
  return LIGHT_COLOURS.test(value);
}

export function maintenanceBurden(input) {
  if (isUnlinedCashmereMerinoKnit(input)) {
    return { hit: false, reason: HOME_CARE_BUY_REASON };
  }
  const text = blob(input);
  const positive = stripNegatedCare(text);
  const specialist = SPECIALIST_CLEAN.test(text);
  const dryCleanOnly = /dry[\s-]?clean only|do not wash|professionally dry clean|professional dry clean/i.test(text)
    && !/wash at home|machine wash/i.test(positive);
  const handWash = /\bhand[\s-]?wash\b/i.test(text) && !/\bmachine wash\b/i.test(positive);
  const noMachine = /do not machine wash|don't machine wash|never machine wash|no machine wash/i.test(text);
  if (specialist || dryCleanOnly) {
    return { hit: true, reason: 'Dry-clean only care is a high maintenance burden.' };
  }
  if (handWash || noMachine) {
    return { hit: true, reason: 'Hand wash or no machine wash adds care work.' };
  }
  return { hit: false, reason: 'Home washing looks manageable.' };
}

export function fabricFragility(input) {
  const fibres = String(input.fibres || '');
  const hits = [];
  for (const fibre of FRAGILE_FIBRES) {
    if (!fibre.pattern.test(fibres) && !fibre.pattern.test(blob(input))) {
      continue;
    }
    if (fibre.id === 'wool') {
      const unblended = !BLEND_MARKERS.test(fibres);
      if (!unblended) {
        continue;
      }
      hits.push('unblended wool');
      continue;
    }
    hits.push(fibre.label);
  }
  if (!hits.length) {
    return { hit: false, reason: 'Fabric does not look especially fragile.', fibres: [] };
  }
  return {
    hit: true,
    reason: capitalizeSentence(`${hits.join(', ')} needs gentler care.`),
    fibres: hits,
  };
}

export function stainRisk(input) {
  const light = isLightColour(input.colour);
  const fragile = fabricFragility(input).hit;
  const stainTip = String(input.stainTip || '');
  const fibres = String(input.fibres || '');
  const labelled = HIGH_STAIN_CUES.test(stainTip) || /\b(suede|silk)\b/i.test(fibres);
  if (light || fragile || labelled) {
    const bits = [];
    if (light) bits.push('light colour');
    if (fragile) bits.push('delicate fibre');
    if (labelled && !fragile) bits.push('stain note');
    if (labelled && fragile && HIGH_STAIN_CUES.test(stainTip) && !/\b(suede|silk)\b/i.test(fibres)) {
      bits.push('stain note');
    }
    return { hit: true, reason: `Stain risk from ${bits.join(', ')}.` };
  }
  return { hit: false, reason: 'Stain risk looks ordinary.' };
}

export function evaluateBuy(input = {}) {
  const maintenance = maintenanceBurden(input);
  const fragility = fabricFragility(input);
  const stain = stainRisk(input);
  const hits = [maintenance, fragility, stain].filter((item) => item.hit);

  let verdict = 'Buy';
  let reason = 'Home care looks straightforward.';

  if (isUnlinedCashmereMerinoKnit(input)) {
    if (isLightColour(input.colour)) {
      verdict = 'Think twice';
      reason = 'Light cashmere or merino shows marks and needs gentler care.';
    } else {
      verdict = 'Buy';
      reason = HOME_CARE_BUY_REASON;
    }
  } else if (fragility.hit) {
    verdict = 'Think twice';
    reason = fragility.reason;
  } else if (maintenance.hit) {
    verdict = 'Think twice';
    reason = maintenance.reason;
  } else if (stain.hit && isLightColour(input.colour)) {
    verdict = 'Think twice';
    reason = stain.reason;
  }

  reason = capitalizeSentence(reason.replace(/\s+/g, ' ').trim());
  const speechSummary = `${verdict}. ${reason}`;
  return {
    verdict,
    reason,
    speechSummary,
    factors: {
      maintenanceBurden: maintenance,
      fabricFragility: fragility,
      stainRisk: stain,
    },
    hitCount: hits.length,
  };
}
