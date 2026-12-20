import { isUnlinedCashmereMerinoKnit } from './home-care.js';

const CODE_MAP = [
  ['PES', 'polyester'],
  ['PL', 'polyester'],
  ['PA', 'polyamide (nylon)'],
  ['PU', 'polyurethane (plastic)'],
  ['EL', 'elastane'],
  ['EA', 'elastane'],
  ['CO', 'cotton'],
  ['WO', 'wool'],
  ['WV', 'wool'],
  ['LI', 'linen'],
  ['SE', 'silk'],
  ['WS', 'cashmere'],
  ['VI', 'viscose'],
  ['CV', 'viscose'],
  ['AC', 'acrylic'],
  ['PAN', 'acrylic'],
];

const GRADE_LABELS = {
  A: 'Eco natural',
  B: '100% natural',
  C: 'Semi-synthetic',
  D: 'Plastic fibre',
  E: 'Heavy plastic mix',
};

function careBlob(input = {}) {
  return [
    input.garmentName,
    input.fibres,
    input.dryCleanVerdict,
    input.stainTip,
    ...(input.symbols || []),
    ...(input.washSteps || []),
  ].filter(Boolean).join(' ');
}

export function decodeFibreCodes(text) {
  let value = String(text || '');
  for (const [code, name] of CODE_MAP) {
    const pattern = new RegExp(`(^|[^A-Za-z])${code}(?=[^A-Za-z]|$)`, 'gi');
    value = value.replace(pattern, `$1${name}`);
  }
  return value.replace(/\s+/g, ' ').trim();
}

function fibreScore(name) {
  const text = String(name || '').toLowerCase();
  if (/recycled\s+(cashmere|wool)/.test(text) || /organic cotton|linen|hemp|ramie|tencel|lyocell/.test(text)) {
    return { score: 1, family: 'natural', gradeHint: 'A' };
  }
  if (/faux leather|polyurethane|\bpu\b|\bpvc\b/.test(text)) {
    return { score: 5, family: 'faux', gradeHint: 'E' };
  }
  if (/genuine leather|\bleather\b|suede|shearling/.test(text)) {
    return { score: 5, family: 'leather', gradeHint: 'E' };
  }
  if (/coated|heavy plastic/.test(text)) {
    return { score: 5, family: 'coated', gradeHint: 'E' };
  }
  if (/recycled\s+(polyester|nylon|polyamide)/.test(text) || /viscose|rayon|bemberg|cupro|modal/.test(text)) {
    return { score: text.includes('modal') ? 2 : 3, family: text.includes('modal') ? 'natural' : 'semi', gradeHint: text.includes('modal') ? 'B' : 'C' };
  }
  if (/polyester|polyamide|nylon|acrylic|modacrylic|elastane|spandex/.test(text)) {
    return { score: 4, family: 'plastic', gradeHint: 'D' };
  }
  if (/cotton|virgin wool|\bwool\b|cashmere|merino|silk|mohair|alpaca|angora/.test(text)) {
    return { score: 2, family: 'natural', gradeHint: 'B' };
  }
  return { score: 3, family: 'unknown', gradeHint: 'C' };
}

function parseFibreParts(fibres) {
  const decoded = decodeFibreCodes(fibres);
  const parts = [];
  const pattern = /(\d+(?:\.\d+)?)\s*%\s*([^,%]+)/g;
  let match = pattern.exec(decoded);
  while (match) {
    parts.push({
      percent: Number(match[1]),
      name: match[2].replace(/\b(shell|lining|body|trim)\b/gi, '').trim(),
    });
    match = pattern.exec(decoded);
  }
  if (parts.length) {
    return { decoded, parts, weighted: true };
  }
  const names = decoded
    .split(/,|\/|\band\b/i)
    .map((item) => item.replace(/\b(shell|lining|body|trim)\b/gi, '').trim())
    .filter(Boolean);
  const equal = names.length ? 100 / names.length : 100;
  return {
    decoded,
    parts: (names.length ? names : [decoded || 'unknown']).map((name) => ({ percent: equal, name })),
    weighted: false,
  };
}

function gradeFromScore(score) {
  if (score <= 1.5) return 'A';
  if (score <= 2.5) return 'B';
  if (score <= 3.5) return 'C';
  if (score <= 4.5) return 'D';
  return 'E';
}

export function careLevelFor(input = {}) {
  const text = careBlob(input);
  const fibres = decodeFibreCodes(input.fibres || '');
  if (/\b(suede|leather|shearling)\b/i.test(`${fibres} ${text}`) || /leather specialist|specialist clean/i.test(text)) {
    return 'Specialist';
  }
  if (isUnlinedCashmereMerinoKnit({ ...input, fibres })) {
    return 'Gentle at home';
  }
  const homeWash = /or dry clean|hand[\s-]?wash|machine wash/i.test(text.replace(/do not wash at home/ig, ' '));
  if ((/dry[\s-]?clean only|professional(?:ly)? dry[\s-]?clean|do not wash at home/i.test(text) || /\bdry[\s-]?clean\b/i.test(text))
    && !homeWash) {
    return 'Dry clean';
  }
  if (/hand[\s-]?wash|dry flat|lay flat/i.test(text) && !/machine wash/i.test(text)) {
    return 'Gentle at home';
  }
  return 'Easy';
}

export function wrinklesEasily(input = {}) {
  const fibres = decodeFibreCodes(input.fibres || '');
  const text = `${fibres} ${input.garmentName || ''}`;
  if (/\b(linen|hemp|ramie|viscose|rayon)\b/i.test(text)) {
    return true;
  }
  if (/\bsilk\b/i.test(text) && !/\b(polyester|nylon|cotton|elastane|wool|viscose|rayon)\b/i.test(fibres)) {
    return true;
  }
  return false;
}

function gradeELabel(scored) {
  const eParts = scored.filter((part) => part.gradeHint === 'E');
  if (eParts.some((part) => part.family === 'faux')) {
    return 'Faux leather (plastic)';
  }
  if (eParts.some((part) => part.family === 'leather')) {
    return 'Leather (high eco cost)';
  }
  return 'Heavy plastic mix';
}

export function scoreFabricImpact(input = {}) {
  const parsed = parseFibreParts(input.fibres || '');
  const scored = parsed.parts.map((part) => ({ ...part, ...fibreScore(part.name) }));
  const total = scored.reduce((sum, part) => sum + part.percent, 0) || 100;
  const weighted = scored.reduce((sum, part) => sum + (part.score * part.percent), 0) / total;
  let grade = gradeFromScore(weighted);
  if (scored.some((part) => part.gradeHint === 'E' && part.percent >= 20)) {
    grade = 'E';
  }
  const families = new Set(scored.map((part) => part.family));
  let label = GRADE_LABELS[grade];
  if (grade === 'E') {
    label = gradeELabel(scored);
  }
  if (grade === 'C' && families.has('natural') && (families.has('plastic') || families.has('semi'))) {
    label = 'Blended';
  }
  const careLevel = careLevelFor({ ...input, fibres: parsed.decoded });
  const wrinkles = wrinklesEasily({ ...input, fibres: parsed.decoded });
  return {
    grade,
    label,
    score: Number(weighted.toFixed(2)),
    careLevel,
    wrinklesEasily: wrinkles,
    careLine: wrinkles ? `Care: ${careLevel} · Wrinkles easily` : `Care: ${careLevel}`,
    decodedFibres: parsed.decoded || String(input.fibres || ''),
  };
}
