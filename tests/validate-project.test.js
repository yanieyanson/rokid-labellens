import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProject } from '../scripts/validate-project.js';

test('LabelLens app.json and project structure pass AIUI checklist rules', () => {
  const result = validateProject(new URL('..', import.meta.url).pathname);
  assert.equal(result.ok, true, result.errors.join('\n'));
  assert.deepEqual(result.manifest.permissions, ['CAMERA', 'RECORD_AUDIO']);
  assert.equal(result.manifest.pages[0], 'pages/index/index');
  assert.deepEqual(result.manifest.pages, ['pages/index/index', 'pages/care/index', 'pages/buy/index']);
  assert.equal(result.manifest.permissions.includes('SPEECH_RECOGNITION'), false);
});
