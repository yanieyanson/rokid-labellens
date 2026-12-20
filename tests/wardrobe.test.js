import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryStorage,
  saveCard,
  readWardrobe,
  getCard,
  renameCard,
  deleteCard,
  findCardByVoice,
  recallAnswer,
} from '../lib/wardrobe.js';
import { parseVoiceCommand } from '../lib/voice-commands.js';

function sampleCard(storage) {
  return saveCard({
    name: 'black wool coat',
    fibres: 'wool',
    symbols: ['dry clean'],
    washSteps: ['Dry clean.', 'Do not tumble dry.'],
    stainTip: 'Brush off dry soil.',
    dryCleanVerdict: 'Worth it. Structured wool coats keep shape after a professional clean.',
  }, storage);
}

test('saves, reads, renames, and deletes wardrobe cards in local-style storage', () => {
  const storage = createMemoryStorage();
  const saved = sampleCard(storage);
  assert.equal(readWardrobe(storage).length, 1);
  assert.equal(getCard(saved.id, storage).name, 'black wool coat');

  const renamed = renameCard(saved.id, 'winter coat', storage);
  assert.equal(renamed.name, 'winter coat');
  assert.equal(getCard(saved.id, storage).fibres, 'wool');

  assert.equal(deleteCard(saved.id, storage), true);
  assert.equal(readWardrobe(storage).length, 0);
});

test('does not persist unexpected photo fields', () => {
  const storage = createMemoryStorage();
  const saved = saveCard({
    name: 'navy cotton tee',
    fibres: 'cotton',
    symbols: ['machine wash'],
    washSteps: ['Machine wash at 30C.'],
    stainTip: 'Treat stains quickly.',
    dryCleanVerdict: 'Skip — wash at home.',
    photo: 'data:image/jpeg;base64,AAAA',
    serialNumber: 'should-not-store',
  }, storage);
  assert.equal(saved.photo, undefined);
  assert.equal(saved.serialNumber, undefined);
  const raw = JSON.parse(storage.getItem('labellens.wardrobe.v1'));
  assert.equal(raw[0].photo, undefined);
  assert.deepEqual(Object.keys(raw[0]).sort(), [
    'dryCleanVerdict',
    'fibres',
    'id',
    'name',
    'savedAt',
    'stainTip',
    'symbols',
    'washSteps',
  ]);
});

test('fuzzy voice recall matches a saved card and answers from that card', () => {
  const storage = createMemoryStorage();
  sampleCard(storage);
  saveCard({
    name: 'navy cotton tee',
    fibres: 'cotton',
    symbols: ['machine wash 30C'],
    washSteps: ['Machine wash at 30C.'],
    stainTip: 'Use cool water.',
    dryCleanVerdict: 'Skip — wash at home.',
  }, storage);

  const command = parseVoiceCommand('How do I wash my black wool coat?');
  assert.equal(command.type, 'recall');
  const match = findCardByVoice(command.query, storage);
  assert.equal(match.card.name, 'black wool coat');
  const answer = recallAnswer(match.card);
  assert.match(answer, /Dry clean/);
  assert.doesNotMatch(answer, /Machine wash at 30C/);
});

test('voice rename command extracts the new name', () => {
  const command = parseVoiceCommand('call it black wool coat');
  assert.equal(command.type, 'rename');
  assert.equal(command.name, 'black wool coat');
});

test('unknown garment does not invent a wash recipe', () => {
  const storage = createMemoryStorage();
  sampleCard(storage);
  const match = findCardByVoice('red silk scarf', storage);
  assert.equal(match.card, null);
  assert.equal(recallAnswer(null), 'I do not have a saved card for that garment.');
});
