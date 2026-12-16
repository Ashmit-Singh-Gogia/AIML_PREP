import { mkdirSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { readBank } from './bank.ts'

// Inline the entire site so it can also open via file:// or a Pages subdirectory.
const { outputFiles } = await build({
  entryPoints: ['src/main.tsx'],
  outfile: 'quiz.js',
  write: false,
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  charset: 'utf8',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
})
const script = outputFiles.find((file) => file.path.endsWith('.js'))!.text
const style = outputFiles.find((file) => file.path.endsWith('.css'))!.text
const data = JSON.stringify(readBank()).replaceAll('<', '\\u003c')
const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#f6f8fc">
    <title>PrepLab · AI/ML exam prep</title>
    <style>${style}</style>
  </head>
  <body>
    <div id="root"></div>
    <noscript>Enable JavaScript to practise the quiz in this browser.</noscript>
    <script id="questions" type="application/json">${data}</script>
    <script>${script}</script>
  </body>
</html>
`
mkdirSync('docs', { recursive: true })
// Keep the previous Pages source and download link usable.
for (const path of ['index.html', 'docs/index.html', 'Practice.html']) writeFileSync(path, html)
console.log('Static quiz ready in index.html, docs/index.html and Practice.html')
