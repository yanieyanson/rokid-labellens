import { capitalizeSentence } from './rubric.js';

function careBlob(parsed = {}) {
  return [
    parsed.dryCleanVerdict,
    parsed.speechSummary,
    ...(parsed.washSteps || []),
    ...(parsed.symbols || []),
  ].filter(Boolean).join(' ');
}

export function needsCareFlip(parsed = {}) {
  if (parsed.needsCareFlip) {
    return true;
  }
  const text = careBlob(parsed);
  return /flip the tag|see reverse|scan the back for care/i.test(text);
}

export function careHeadline(parsed = {}) {
  if (needsCareFlip(parsed)) {
    return 'FLIP THE TAG';
  }
  const text = careBlob(parsed);
  if (parsed.homeCareOverride || (/^skip/i.test(String(parsed.dryCleanVerdict || '')) && /hand[\s-]?wash cold|cold soak/i.test(text))) {
    return 'HAND WASH COLD';
  }
  const homeWashAllowed = /or dry clean|hand[\s-]?wash|machine wash/i.test(text)
    && !/dry[\s-]?clean only|professional(?:ly)? dry[\s-]?clean only|leather specialist/i.test(text);
  if (!homeWashAllowed && /dry[\s-]?clean only|professional(?:ly)? dry[\s-]?clean|leather specialist/i.test(text)) {
    return 'DRY CLEAN ONLY';
  }
  if (/hand[\s-]?wash cold/i.test(text)) {
    return 'HAND WASH COLD';
  }
  if (/hand[\s-]?wash/i.test(text)) {
    return 'HAND WASH';
  }
  if (/machine wash cold/i.test(text)) {
    return 'MACHINE WASH COLD';
  }
  if (/machine wash/i.test(text)) {
    return 'MACHINE WASH';
  }
  if (/^worth it/i.test(String(parsed.dryCleanVerdict || ''))) {
    return 'DRY CLEAN';
  }
  if (/^skip/i.test(String(parsed.dryCleanVerdict || ''))) {
    return 'WASH AT HOME';
  }
  return 'CHECK LABEL';
}

function shorten(text, max = 72) {
  const value = String(text || '').replace(/\s+/g, ' ').trim();
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, max - 1).trim()}…`;
}

export function checkManuallyLine(uncertainSymbols) {
  const list = Array.isArray(uncertainSymbols) ? uncertainSymbols : [];
  if (!list.length) {
    return '';
  }
  const cleaned = list
    .map((item) => String(item || '').replace(/:?\s*check manually/ig, '').trim())
    .filter(Boolean);
  if (!cleaned.length) {
    return 'Check manually: unclear symbol';
  }
  return `Check manually: ${cleaned.join(' · ')}`;
}

export function careGlance(parsed = {}) {
  const steps = (parsed.washSteps || []).slice(0, parsed.homeCareOverride ? 1 : 2).join(' ');
  const verdict = String(parsed.dryCleanVerdict || '').trim();
  const action = steps || verdict;
  return {
    headline: careHeadline(parsed),
    fibresLine: `Fibres: ${parsed.fibres || 'check manually'}`,
    actionLine: shorten(action, 84),
    stainLine: parsed.stainTip ? `Stain: ${shorten(parsed.stainTip, 68)}` : '',
    checkLine: checkManuallyLine(parsed.uncertainSymbols),
  };
}

export function buyHeadline(verdict) {
  const text = String(verdict || '').trim();
  if (/think twice/i.test(text)) {
    return 'THINK TWICE';
  }
  if (/^buy$/i.test(text)) {
    return 'BUY';
  }
  return text.toUpperCase() || 'CHECK TAG';
}

export function shortBuyReason(reason) {
  const first = String(reason || '').split(/(?<=\.)\s/)[0] || reason;
  return capitalizeSentence(shorten(first, 84));
}
