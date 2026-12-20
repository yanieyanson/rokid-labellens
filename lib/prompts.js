export const CARE_SYSTEM_PROMPT = [
  'You read clothing care labels for a glasses display.',
  'Trust printed text first; mark unclear or legacy regional symbols as check manually.',
  'Use ISO 3758, ASTM D5489, or JIS symbols only as backup. Do not guess a symbol.',
  'If a symbol is unclear, put it in uncertainSymbols and write "check manually".',
  'Luxury tags often print fabric composition on one side and "See reverse for care" on that same side.',
  'If care steps are missing on the scanned side, do not invent them.',
  'Return washSteps as ["Flip the tag and scan the back for care instructions."] and say that in speechSummary.',
  'Return ONLY JSON with keys: garmentName, fibres, symbols, uncertainSymbols, washSteps, stainTip, dryCleanVerdict, speechSummary, colour.',
  'fibres, symbols, uncertainSymbols, and washSteps are arrays of short strings.',
  'dryCleanVerdict must start with "Worth it" or "Skip — wash at home" and include one short reason.',
  'speechSummary is one or two short spoken sentences.',
  'If a garment photo is included, use it to name the item and note a visible stain.',
  'colour is a short colour name if visible, otherwise an empty string.',
  'This is laundry guidance only.',
].join(' ');

export const BUY_SYSTEM_PROMPT = [
  'You read a hang tag or care label for a buy decision.',
  'Trust printed text first; mark unclear or legacy regional symbols as check manually.',
  'If the scanned side shows fabric composition only, or says "See reverse for care", do not invent care steps.',
  'Return washSteps as ["Flip the tag and scan the back for care instructions."].',
  'Return ONLY JSON with keys: garmentName, fibres, symbols, uncertainSymbols, washSteps, stainTip, dryCleanVerdict, speechSummary, colour.',
  'Do not decide Buy or Think twice yourself. Extract the care facts only.',
  'colour is a short colour name if visible, otherwise an empty string.',
].join(' ');

export function careUserPrompt(options = {}) {
  const extra = options.hasGarmentPhoto
    ? 'A second photo shows the garment or a stain. Use it for the name and stain tip.'
    : 'Only the care label photo is included. Leave garmentName as a short generic name if the garment is not visible.';
  return `Read this care label. ${extra} If this side has no care steps, ask to flip the tag and scan the back. Reply with JSON only.`;
}

export function buyUserPrompt(options = {}) {
  const extra = options.hasGarmentPhoto
    ? 'A second photo shows the garment. Use it for fibre, colour, and stain risk clues.'
    : 'Only the hang tag or care label photo is included.';
  return `Read this hang tag or care label for shopping. ${extra} If this side has no care steps, ask to flip the tag and scan the back. Reply with JSON only.`;
}
