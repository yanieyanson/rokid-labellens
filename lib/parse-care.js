const CARE_KEYS = [
  'garmentName',
  'fibres',
  'symbols',
  'uncertainSymbols',
  'washSteps',
  'stainTip',
  'dryCleanVerdict',
  'speechSummary',
];

export function extractJsonObject(raw) {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return { ok: true, value: raw };
  }

  const text = String(raw == null ? '' : raw).trim();
  if (!text) {
    return { ok: false, error: 'empty response' };
  }

  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text;
  const direct = tryParse(candidate);
  if (direct.ok) {
    return direct;
  }

  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start >= 0 && end > start) {
    return tryParse(candidate.slice(start, end + 1));
  }

  return { ok: false, error: 'no json object' };
}

function tryParse(text) {
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { ok: false, error: 'json is not an object' };
    }
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
}

function asString(value, fallback = '') {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return fallback;
}

function asStringList(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => asString(item))
      .filter(Boolean);
  }
  const text = asString(value);
  if (!text) {
    return [];
  }
  return text
    .split(/\n|;|\u2022/)
    .map((item) => item.replace(/^\s*[-*]\s*/, '').trim())
    .filter(Boolean);
}

function normalizeUncertain(list) {
  return list.map((item) => {
    const text = asString(item);
    if (!text) {
      return '';
    }
    if (/check manually/i.test(text)) {
      return text;
    }
    return `${text}: check manually`;
  }).filter(Boolean);
}

function normalizeVerdict(value) {
  const text = asString(value);
  if (!text) {
    return 'Skip — wash at home. The label does not require a dry cleaner.';
  }
  if (/^worth it/i.test(text)) {
    return text;
  }
  if (/^skip/i.test(text)) {
    return text;
  }
  if (/dry[\s-]?clean/i.test(text) && /worth|needed|required|only/i.test(text)) {
    return `Worth it. ${text}`;
  }
  return `Skip — wash at home. ${text}`;
}

export function fallbackCare(raw, extras = {}) {
  const snippet = asString(raw).slice(0, 180);
  return {
    ok: false,
    garmentName: extras.garmentName || 'Garment',
    fibres: extras.fibres || 'check manually',
    symbols: [],
    uncertainSymbols: ['label read: check manually'],
    washSteps: ['Retake a sharp close-up of the care label.', 'Check the printed text by hand before washing.'],
    stainTip: extras.stainTip || 'Blot, do not rub. Check the label before treating a stain.',
    dryCleanVerdict: 'Skip — wash at home. Confirm the label by hand first.',
    speechSummary: 'I could not read that label clearly. Please retake the photo or check the label by hand.',
    parseError: snippet || 'unreadable model response',
    rawKeys: [],
  };
}

export function parseCareResponse(raw, extras = {}) {
  const extracted = extractJsonObject(raw);
  if (!extracted.ok) {
    return fallbackCare(raw, extras);
  }

  const source = extracted.value;
  const fibresList = asStringList(source.fibres);
  const symbols = asStringList(source.symbols);
  const uncertainSymbols = normalizeUncertain(asStringList(source.uncertainSymbols));
  const washSteps = asStringList(source.washSteps);
  const garmentName = asString(source.garmentName, extras.garmentName || 'Garment');
  const fibres = fibresList.length ? fibresList.join(', ') : asString(source.fibres, 'check manually');
  const stainTip = asString(source.stainTip, extras.stainTip || 'Blot the stain and follow the wash steps.');
  const dryCleanVerdict = normalizeVerdict(source.dryCleanVerdict);
  const speechSummary = asString(
    source.speechSummary,
    `${garmentName}. ${washSteps[0] || 'Check the care label before washing.'}`
  );

  const missingCore = !washSteps.length && !symbols.length && fibres === 'check manually';
  if (missingCore) {
    return fallbackCare(raw, { ...extras, garmentName });
  }

  return {
    ok: true,
    garmentName,
    fibres,
    symbols,
    uncertainSymbols,
    washSteps: washSteps.length ? washSteps : ['Follow the printed care text. Unclear symbols: check manually.'],
    stainTip,
    dryCleanVerdict,
    speechSummary,
    parseError: '',
    rawKeys: CARE_KEYS.filter((key) => Object.prototype.hasOwnProperty.call(source, key)),
  };
}

export function careCardFromRead(read, extras = {}) {
  const parsed = read && read.garmentName ? read : parseCareResponse(read, extras);
  return {
    name: parsed.garmentName,
    fibres: parsed.fibres,
    symbols: parsed.symbols,
    washSteps: parsed.washSteps,
    stainTip: parsed.stainTip,
    dryCleanVerdict: parsed.dryCleanVerdict,
    uncertainSymbols: parsed.uncertainSymbols || [],
    speechSummary: parsed.speechSummary || '',
  };
}
