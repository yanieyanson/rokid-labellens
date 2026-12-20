export const CARE_SYSTEM_PROMPT = [
  'You read clothing care labels for a glasses display.',
  'Trust printed text first. Use ISO 3758 or ASTM D5489 symbols only as backup.',
  'If a symbol is unclear, put it in uncertainSymbols and write "check manually". Do not guess.',
  'Return ONLY JSON with keys: garmentName, fibres, symbols, uncertainSymbols, washSteps, stainTip, dryCleanVerdict, speechSummary.',
  'fibres, symbols, uncertainSymbols, and washSteps are arrays of short strings.',
  'dryCleanVerdict must start with "Worth it" or "Skip — wash at home" and include one short reason.',
  'speechSummary is one or two short spoken sentences.',
  'If a garment photo is included, use it to name the item and note a visible stain.',
  'This is laundry guidance only.',
].join(' ');

export const BUY_SYSTEM_PROMPT = [
  'You read a hang tag or care label for a buy decision.',
  'Trust printed text first. If a symbol is unclear, write "check manually".',
  'Return ONLY JSON with keys: garmentName, fibres, symbols, uncertainSymbols, washSteps, stainTip, dryCleanVerdict, speechSummary, colour.',
  'Do not decide Buy or Think twice yourself. Extract the care facts only.',
  'colour is a short colour name if visible, otherwise an empty string.',
].join(' ');

export function careUserPrompt(options = {}) {
  const extra = options.hasGarmentPhoto
    ? 'A second photo shows the garment or a stain. Use it for the name and stain tip.'
    : 'Only the care label photo is included. Leave garmentName as a short generic name if the garment is not visible.';
  return `Read this care label. ${extra} Reply with JSON only.`;
}

export function buyUserPrompt(options = {}) {
  const extra = options.hasGarmentPhoto
    ? 'A second photo shows the garment. Use it for fibre, colour, and stain risk clues.'
    : 'Only the hang tag or care label photo is included.';
  return `Read this hang tag or care label for shopping. ${extra} Reply with JSON only.`;
}
