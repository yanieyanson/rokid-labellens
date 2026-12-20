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
  if (/^(confirm|save|save it|yes save|looks right)$/.test(text)) {
    return { type: 'confirm', text };
  }
  if (/^(listen|voice|speak)$/.test(text)) {
    return { type: 'listen', text };
  }

  const rename = text.match(/^(?:call it|rename(?: it)?(?: to)?|name it)\s+(.+)$/);
  if (rename) {
    return { type: 'rename', name: rename[1].trim(), text };
  }

  const recall = text.match(/^(?:how do i wash(?: my)?|how to wash(?: my)?|wash(?: my)?|care for(?: my)?|what about(?: my)?)\s+(.+)$/);
  if (recall) {
    return { type: 'recall', query: recall[1].trim(), text };
  }

  if (/\b(to buy|buy|shopping|should i buy)\b/.test(text)) {
    return { type: 'mode', mode: 'buy', text };
  }
  if (/\b(saved|wardrobe|my clothes|recall)\b/.test(text)) {
    return { type: 'mode', mode: 'saved', text };
  }
  if (/\b(care|scan|laundry|wash this|read label)\b/.test(text)) {
    return { type: 'mode', mode: 'care', text };
  }

  return { type: 'unknown', text };
}

export function extractGarmentQuery(transcript) {
  const command = parseVoiceCommand(transcript);
  if (command.type === 'recall') {
    return command.query;
  }
  return clean(transcript)
    .replace(/^(how do i wash|how to wash|wash|care for)\s+(my\s+)?/, '')
    .trim();
}
