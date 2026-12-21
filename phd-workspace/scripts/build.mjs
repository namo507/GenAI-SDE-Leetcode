import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = (...parts) => path.join(root, 'src', ...parts);
const output = (...parts) => path.join(root, 'build', ...parts);

const config = { bundle: true, logLevel: 'warning', legalComments: 'none', minify: true, target: 'es2022', format: 'esm' };
const browser = await build({
  ...config, entryPoints: [source('app.jsx')], define: { 'process.env.NODE_ENV': '"production"' }, write: false,
});
const assets = {
  '/index.html': ['text/html; charset=utf-8', await readFile(source('index.html'))],
  '/favicon.svg': ['image/svg+xml', await readFile(source('favicon.svg'))],
  '/style.css': ['text/css; charset=utf-8', Buffer.concat([
    await readFile(source('style.css')), await readFile(source('cv/editor.css')),
  ])],
  '/app.js': ['text/javascript; charset=utf-8', browser.outputFiles[0].contents],
  '/live.json': ['application/json; charset=utf-8', await readFile(path.join(root, 'data', 'live', 'live.json')).catch(() => Buffer.from('{}'))],
};

await mkdir(output(), { recursive: true });
const virtualAssets = Object.fromEntries(
  Object.entries(assets).map(([name, [contentType, content]]) => [name, { contentType, base64: gzipSync(content).toString('base64') }]),
);
await build({
  ...config, entryPoints: [source('worker.mjs')], outfile: output('worker.mjs'),
  plugins: [{
    name: 'embed-workspace-assets',
    setup(builder) {
      builder.onResolve({ filter: /generated-assets\.mjs$/ }, () => ({ path: 'assets', namespace: 'workspace' }));
      builder.onLoad({ filter: /^assets$/, namespace: 'workspace' }, () => ({ contents: `export default ${JSON.stringify(virtualAssets)};` }));
    },
  }],
});
for (const [name, [, data]] of Object.entries(assets)) await writeFile(output(name.slice(1)), data);
console.log(`Built PhD Workspace in ${output()}`);
