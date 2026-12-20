export const WARDROBE_KEY = 'labellens.wardrobe.v1';

export function createMemoryStorage(seed = {}) {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
    removeItem(key) {
      delete data[key];
    },
  };
}

export function resolveStorage(storage) {
  if (storage) {
    return storage;
  }
  if (typeof localStorage !== 'undefined' && localStorage) {
    return localStorage;
  }
  return createMemoryStorage();
}

function nowIso() {
  return new Date().toISOString();
}

function makeId() {
  return `ll-${Date.now().toString(36)}-${Math.random().toString(16).slice(2, 8)}`;
}

export function normalizeCard(input = {}) {
  return {
    id: input.id || makeId(),
    name: String(input.name || input.garmentName || 'Garment').trim() || 'Garment',
    fibres: String(input.fibres || '').trim(),
    symbols: Array.isArray(input.symbols) ? input.symbols.map(String) : [],
    washSteps: Array.isArray(input.washSteps) ? input.washSteps.map(String) : [],
    stainTip: String(input.stainTip || '').trim(),
    dryCleanVerdict: String(input.dryCleanVerdict || '').trim(),
    savedAt: input.savedAt || nowIso(),
  };
}

export function readWardrobe(storage) {
  const store = resolveStorage(storage);
  const raw = store.getItem(WARDROBE_KEY);
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.map((item) => normalizeCard(item));
  } catch (_error) {
    return [];
  }
}

export function writeWardrobe(cards, storage) {
  const store = resolveStorage(storage);
  const clean = (cards || []).map((card) => normalizeCard(card));
  store.setItem(WARDROBE_KEY, JSON.stringify(clean));
  return clean;
}

export function saveCard(input, storage) {
  const cards = readWardrobe(storage);
  const card = normalizeCard(input);
  const index = cards.findIndex((item) => item.id === card.id);
  if (index >= 0) {
    cards[index] = { ...cards[index], ...card, savedAt: cards[index].savedAt };
  } else {
    cards.unshift(card);
  }
  writeWardrobe(cards, storage);
  return card;
}

export function getCard(id, storage) {
  return readWardrobe(storage).find((card) => card.id === id) || null;
}

export function renameCard(id, name, storage) {
  const cards = readWardrobe(storage);
  const index = cards.findIndex((card) => card.id === id);
  if (index < 0) {
    return null;
  }
  const nextName = String(name || '').trim();
  if (!nextName) {
    return cards[index];
  }
  cards[index] = { ...cards[index], name: nextName };
  writeWardrobe(cards, storage);
  return cards[index];
}

export function deleteCard(id, storage) {
  const cards = readWardrobe(storage);
  const next = cards.filter((card) => card.id !== id);
  writeWardrobe(next, storage);
  return next.length !== cards.length;
}

export function clearWardrobe(storage) {
  writeWardrobe([], storage);
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(value) {
  return normalizeText(value).split(' ').filter((token) => token.length > 1);
}

function levenshtein(a, b) {
  const left = normalizeText(a);
  const right = normalizeText(b);
  if (left === right) return 0;
  if (!left.length) return right.length;
  if (!right.length) return left.length;
  const rows = Array.from({ length: left.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= right.length; j += 1) {
    rows[0][j] = j;
  }
  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost
      );
    }
  }
  return rows[left.length][right.length];
}

export function scoreNameMatch(query, name) {
  const q = normalizeText(query);
  const n = normalizeText(name);
  if (!q || !n) return 0;
  if (q === n) return 1;
  if (n.includes(q) || q.includes(n)) return 0.92;

  const qTokens = tokens(q);
  const nTokens = tokens(n);
  if (!qTokens.length || !nTokens.length) return 0;
  const overlap = qTokens.filter((token) => nTokens.includes(token)).length;
  const tokenScore = overlap / Math.max(qTokens.length, nTokens.length);
  const distance = levenshtein(q, n);
  const editScore = 1 - distance / Math.max(q.length, n.length);
  return Math.max(tokenScore, editScore);
}

export function findCardByVoice(query, storage, threshold = 0.55) {
  const cards = readWardrobe(storage);
  let best = null;
  let bestScore = 0;
  for (const card of cards) {
    const score = scoreNameMatch(query, card.name);
    if (score > bestScore) {
      best = card;
      bestScore = score;
    }
  }
  if (!best || bestScore < threshold) {
    return { card: null, score: bestScore };
  }
  return { card: best, score: bestScore };
}

export function recallAnswer(card) {
  if (!card) {
    return 'I do not have a saved card for that garment.';
  }
  const steps = (card.washSteps || []).join(' ');
  return `${card.name}. ${steps} ${card.stainTip} Dry cleaning: ${card.dryCleanVerdict}`.replace(/\s+/g, ' ').trim();
}
