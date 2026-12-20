function clean(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseVoiceCommand(transcript) {
  const text = clean(transcript);
  if (!text) {
    return { type: 'unknown', text: '' };
  }

  if (/^(cancel|stop|never mind|go back|back)$/.test(text)) {
    return { type: 'cancel', text };
  }
  if (/^(retake|try again|retry|scan again)$/.test(text)) {
    return { type: 'retake', text };
  }
  if (/^(listen|voice|speak)$/.test(text)) {
    return { type: 'listen', text };
  }
  if (/^(add stain photo|stain photo|garment photo)$/.test(text)) {
    return { type: 'stain', text };
  }

  if (/\b(to buy|buy|shopping|should i buy)\b/.test(text)) {
    return { type: 'mode', mode: 'buy', text };
  }
  if (/\b(care|scan|laundry|wash this|read label)\b/.test(text)) {
    return { type: 'mode', mode: 'care', text };
  }

  return { type: 'unknown', text };
}
