// Runs after the build. Makes the extension easy to install from GitHub:
// - manifest.json in the main folder, so choosing that folder works as well as choosing dist
// - side-window.zip, with the files directly inside
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('dist/manifest.json', 'utf8'));
const inDist = (file) => `dist/${file}`;
manifest.icons = Object.fromEntries(Object.entries(manifest.icons).map(([size, file]) => [size, inDist(file)]));
manifest.background.service_worker = inDist(manifest.background.service_worker);
manifest.action.default_popup = inDist(manifest.action.default_popup);
for (const script of manifest.content_scripts) {
  script.js = script.js.map(inDist);
  script.css = script.css.map(inDist);
}
writeFileSync('manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);

if (process.platform === 'win32') {
  rmSync('side-window.zip', { force: true });
  execFileSync(`${process.env.SystemRoot}\\System32\\tar.exe`,
    ['-a', '-cf', '../side-window.zip', 'manifest.json', 'content.js', 'content.css', 'worker.js', 'popup.html', 'popup.js', 'icons'], { cwd: 'dist' });
}
