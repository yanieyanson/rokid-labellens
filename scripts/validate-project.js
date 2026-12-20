import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ALLOWED_PERMISSIONS = new Set([
  'CAMERA',
  'RECORD_AUDIO',
  'GEOLOCATION',
  'READ_MEDIA_IMAGES',
  'READ_MEDIA_AUDIO',
  'CREATE_MEDIA_IMAGES',
  'CREATE_MEDIA_AUDIO',
]);

const FORBIDDEN_SNIPPETS = [
  'SPEECH_RECOGNITION',
  'getDeviceSerialNumber',
  'openai',
  'anthropic',
  'supabase',
  'vertex',
  'googleapis',
];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'release' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

export function validateProject(rootDir) {
  const errors = [];
  const warnings = [];
  const root = path.resolve(rootDir);

  for (const required of ['AGENTS.md', 'app.json', 'app.js']) {
    if (!fs.existsSync(path.join(root, required))) {
      errors.push(`Missing ${required}`);
    }
  }

  let manifest = null;
  try {
    manifest = JSON.parse(read(path.join(root, 'app.json')));
  } catch (error) {
    errors.push(`app.json is not valid JSON: ${error.message}`);
    return { ok: false, errors, warnings, manifest };
  }

  if (!Array.isArray(manifest.pages) || manifest.pages.length === 0) {
    errors.push('app.json.pages must be a non-empty array');
  }
  if (manifest.workers) {
    errors.push('Use agentWorkers, not the removed workers field');
  }
  if (manifest.agentWorkers) {
    warnings.push('LabelLens does not need an Agent Worker');
  }

  const permissions = Array.isArray(manifest.permissions) ? manifest.permissions : [];
  for (const permission of permissions) {
    if (!ALLOWED_PERMISSIONS.has(permission)) {
      errors.push(`Unknown or removed permission: ${permission}`);
    }
  }
  if (!permissions.includes('CAMERA')) errors.push('CAMERA permission is required');
  if (!permissions.includes('RECORD_AUDIO')) errors.push('RECORD_AUDIO permission is required');
  if (permissions.includes('SPEECH_RECOGNITION')) {
    errors.push('SPEECH_RECOGNITION was removed; use RECORD_AUDIO only');
  }

  for (const route of manifest.pages || []) {
    if (typeof route !== 'string' || !route || route.includes('..') || path.isAbsolute(route)) {
      errors.push(`Invalid page route: ${route}`);
      continue;
    }
    const ink = path.join(root, `${route}.ink`);
    const wxml = path.join(root, `${route}.wxml`);
    const js = path.join(root, `${route}.js`);
    const json = path.join(root, `${route}.json`);
    const wxss = path.join(root, `${route}.wxss`);
    const hasInk = fs.existsSync(ink);
    const hasMulti = fs.existsSync(wxml) && fs.existsSync(js);
    if (hasInk && (fs.existsSync(wxml) || fs.existsSync(js) || fs.existsSync(json) || fs.existsSync(wxss))) {
      errors.push(`Route ${route} mixes .ink and multi-file sources`);
    }
    if (!hasInk && !hasMulti) {
      errors.push(`Route ${route} does not resolve to a Page source`);
    }
    if (hasInk) {
      const source = read(ink);
      if (!source.includes('<script setup>') || !source.includes('<page>') || !source.includes('export default')) {
        errors.push(`${route}.ink is missing required .ink blocks or export default`);
      }
      if (/\bPage\s*\(/.test(source) || /\bApp\s*\(/.test(source)) {
        errors.push(`${route}.ink uses a removed registration call`);
      }
      const defMatch = source.match(/<script def>([\s\S]*?)<\/script>/);
      if (defMatch) {
        try {
          JSON.parse(defMatch[1]);
        } catch (error) {
          errors.push(`${route}.ink <script def> is not valid JSON`);
        }
      }
    }
  }

  const appJs = read(path.join(root, 'app.js'));
  if (!appJs.includes('export default')) {
    errors.push('app.js must default-export the app logic object');
  }

  const files = walk(root);
  for (const file of files) {
    const rel = path.relative(root, file);
    if (!/\.(js|ink|json|md|wxss)$/.test(file)) continue;
    const text = read(file);
    const forbiddenName = ['S', 'hen'].join('');
    if (new RegExp(`\\b${forbiddenName}\\b`).test(text)) {
      errors.push(`${rel} contains a forbidden personal name`);
    }
    if (!/\.(js|ink|json|wxss)$/.test(file)) continue;
    for (const snippet of FORBIDDEN_SNIPPETS) {
      if (text.toLowerCase().includes(snippet.toLowerCase()) && !rel.startsWith('docs/') && !rel.startsWith('tests/') && !rel.startsWith('scripts/')) {
        errors.push(`${rel} contains forbidden snippet ${snippet}`);
      }
    }
  }

  const styleFiles = files.filter((file) => file.endsWith('.wxss') || file.endsWith('.ink'));
  const allowedColor = /#40ff5e|#000000|#000|rgba\(\s*64\s*,\s*255\s*,\s*94\s*,|transparent/i;
  for (const file of styleFiles) {
    const text = read(file);
    const colors = text.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g) || [];
    for (const color of colors) {
      if (!allowedColor.test(color) && !/^rgba\(\s*64\s*,\s*255\s*,\s*94/i.test(color)) {
        errors.push(`${path.relative(root, file)} uses a second colour: ${color}`);
      }
    }
    if (/#ff3b30|#f00|#ff0000|red\b/i.test(text) && file.endsWith('.wxss')) {
      errors.push(`${path.relative(root, file)} uses a red error colour`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, manifest };
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const root = process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const result = validateProject(root);
  if (result.warnings.length) {
    console.log(result.warnings.join('\n'));
  }
  if (!result.ok) {
    console.error(result.errors.join('\n'));
    process.exit(1);
  }
  console.log('LabelLens project validation passed');
}
