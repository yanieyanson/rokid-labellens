import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceCommand } from '../lib/voice-commands.js';

test('voice mode commands open CARE or TO BUY only', () => {
  assert.deepEqual(parseVoiceCommand('CARE').mode, 'care');
  assert.deepEqual(parseVoiceCommand('TO BUY').mode, 'buy');
  assert.equal(parseVoiceCommand('saved cards').type, 'unknown');
});

test('scan again is treated as retake', () => {
  assert.equal(parseVoiceCommand('scan again').type, 'retake');
});
