import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

// Bundle a portable, network-free edition as well as the local desk.
const { outputFiles } = await build({
  entryPoints: ['web/app.jsx'], outdir: 'dist', bundle: true, minify: true,
  loader: { '.woff2': 'dataurl' }, write: false, jsx: 'automatic', target: 'es2022'
});
const asset = ext => outputFiles.find(f => f.path.endsWith(ext)).text;
const notices = ['munkres-js','react','react-dom','scheduler','lucide-react',
  '@fontsource-variable/fraunces','@fontsource-variable/dm-sans'].map(pkg =>
    `${pkg}\n${readFileSync(`node_modules/${pkg}/LICENSE`, 'utf8')}`).join('\n');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Gift Relay | Matching desk</title><link rel="icon" href="data:,">
<style>${asset('.css')}</style></head>
<body><div id="root"></div><script>${asset('.js')}</script>
<script type="text/plain" id="license-notices">${notices}</script></body></html>`);
