import { readFileSync, writeFileSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { resolve, dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const project = resolve(root, '..');
const source = join(project, 'dist', 'audio');
const dist = join(root, 'dist');
const zip = join(root, 'sheep-garden-minitool.zip');
const audio = { music: { file: 'serene-meadow.mp3', bitrate: 192000 }, chew: { file: 'sheep-chewing.mp3', bitrate: 160000 } };
const allowed = new Set(['.html', '.css', '.js', '.json', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.woff', '.woff2']);

rmSync(zip, { force: true });
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
copyFileSync(join(root, 'source', 'index.html'), join(dist, 'index.html'));
copyFileSync(join(root, 'source', 'app.js'), join(dist, 'app.js'));

const temporary = mkdtempSync(join(tmpdir(), 'sheep-audio-'));
let entries;
try {
  entries = Object.entries(audio).map(([key, settings]) => {
    const encoded = join(temporary, `${key}.m4a`);
    const conversion = spawnSync('afconvert', [join(source, settings.file), '-o', encoded, '-f', 'm4af', '-d', 'aac', '-b', String(settings.bitrate)], { encoding: 'utf8' });
    if (conversion.status !== 0) throw new Error(`Audio conversion failed for ${settings.file}: ${conversion.stderr}`);
    const bytes = readFileSync(encoded);
    const chunks = [];
    for (let offset = 0; offset < bytes.length; offset += 48 * 1024) {
      chunks.push(JSON.stringify(bytes.subarray(offset, offset + 48 * 1024).toString('base64')));
    }
    return `${key}:[${chunks.join(',')}]`;
  });
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
writeFileSync(join(dist, 'audio-data.js'), `window.SHEEP_AUDIO_DATA={${entries.join(',')}};\n`);

const files = readdirSync(dist);
if (!files.includes('index.html') || files.some(file => !allowed.has(extname(file)))) {
  throw new Error('Invalid mini tool output files');
}
const uncompressedSize = files.reduce((sum, file) => sum + statSync(join(dist, file)).size, 0);
if (uncompressedSize > 10_000_000) throw new Error(`Uncompressed output exceeds 10 MB: ${uncompressedSize} bytes`);
const result = spawnSync('zip', ['-q', '-9', zip, ...files], { cwd: dist, encoding: 'utf8' });
if (result.status !== 0) throw new Error(result.stderr || 'zip failed');
const size = statSync(zip).size;
if (size > 10_000_000) throw new Error(`ZIP exceeds 10 MB: ${size} bytes`);
console.log(JSON.stringify({ zip, sizeBytes: size, uncompressedBytes: uncompressedSize, files }));
