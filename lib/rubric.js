const FRAGILE_FIBRES = [
  { id: 'silk', pattern: /\bsilk\b/i, label: 'silk' },
  { id: 'viscose', pattern: /\b(viscose|rayon)\b/i, label: 'viscose' },
  { id: 'acetate', pattern: /\bacetate\b/i, label: 'acetate' },
  { id: 'wool', pattern: /\bwool\b/i, label: 'wool' },
];

const BLEND_MARKERS = /\b(polyester|nylon|acrylic|elastane|spandex|cotton|linen)\b/i;
const LIGHT_COLOURS = /\b(white|cream|ivory|ecru|light|pale|beige)\b/i;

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

export function maintenanceBurden(input) {
  const text = blob(input);
  const dryCleanOnly = /dry[\s-]?clean only|do not wash|professionally dry clean/i.test(text)
    && !/wash at home|machine wash/i.test(text);
  const handWash = /\bhand[\s-]?wash\b/i.test(text) && !/\bmachine wash\b/i.test(text);
  const noMachine = /do not machine wash|no machine wash/i.test(text);
  if (dryCleanOnly) {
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
    reason: `${hits.join(', ')} needs gentler care.`,
    fibres: hits,
  };
}

export function stainRisk(input) {
  const text = blob(input);
  const light = LIGHT_COLOURS.test(text);
  const fragile = fabricFragility(input).hit;
  const labelled = /stain|soil|bleed|fade/i.test(String(input.stainTip || ''));
  if (light || fragile || labelled) {
    const bits = [];
    if (light) bits.push('light colour');
    if (fragile) bits.push('delicate fibre');
    if (labelled) bits.push('stain note');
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
  let reason = 'Home care looks straightforward and the fabric is durable.';

  if (maintenance.hit && fragility.hit) {
    verdict = 'Think twice';
    reason = `${maintenance.reason} ${fragility.reason}`;
  } else if (fragility.hit && stain.hit) {
    verdict = 'Think twice';
    reason = `${fragility.reason} ${stain.reason}`;
  } else if (maintenance.hit) {
    verdict = 'Think twice';
    reason = maintenance.reason;
  } else if (fragility.hit) {
    verdict = 'Think twice';
    reason = fragility.reason;
  } else if (stain.hit && LIGHT_COLOURS.test(blob(input))) {
    verdict = 'Think twice';
    reason = stain.reason;
  }

  const speechSummary = `${verdict}. ${reason}`;
  return {
    verdict,
    reason: reason.replace(/\s+/g, ' ').trim(),
    speechSummary,
    factors: {
      maintenanceBurden: maintenance,
      fabricFragility: fragility,
      stainRisk: stain,
    },
    hitCount: hits.length,
  };
}
