import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const releaseDir = path.join(root, 'release');
const zipPath = path.join(releaseDir, 'labellens-aiui-studio.zip');
const staging = path.join(releaseDir, '.stage-labellens');

const INCLUDE = [
  'AGENTS.md',
  'app.json',
  'app.js',
  'app.wxss',
  'pages',
  'lib',
  'simulator',
  'assets',
  '.aixignore',
];

function copyRecursive(from, to) {
  const stat = fs.statSync(from);
  if (stat.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const entry of fs.readdirSync(from)) {
      copyRecursive(path.join(from, entry), path.join(to, entry));
    }
    return;
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });
fs.mkdirSync(releaseDir, { recursive: true });

for (const name of INCLUDE) {
  const from = path.join(root, name);
  if (fs.existsSync(from)) {
    copyRecursive(from, path.join(staging, name));
  }
}

fs.rmSync(zipPath, { force: true });
const packed = spawnSync('zip', ['-r', zipPath, '.'], { cwd: staging, stdio: 'inherit' });
if (packed.status !== 0) {
  console.error('zip failed');
  process.exit(packed.status || 1);
}

fs.rmSync(staging, { recursive: true, force: true });
console.log(`Wrote ${zipPath}`);
