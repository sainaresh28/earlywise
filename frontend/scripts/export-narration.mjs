// Lists the narration text of every tour step into public/voiceover/narration.json
import { build } from 'esbuild';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

globalThis.location = { origin: 'http://localhost' };
const out = path.resolve('.tmp/narration.mjs');
await build({ entryPoints: ['src/demo/narrationList.ts'], bundle: true, platform: 'node', format: 'esm', packages: 'external', alias: { '@': './src' }, loader: { '.json': 'json', '.tsx': 'tsx' }, define: { 'import.meta.env': '{}' }, outfile: out, logLevel: 'error' });
const list = (await import(pathToFileURL(out).href)).default;
await mkdir('public/voiceover', { recursive: true });
await writeFile('public/voiceover/narration.json', JSON.stringify(list, null, 2));
console.log(`Wrote ${list.length} narration lines to public/voiceover/narration.json`);
