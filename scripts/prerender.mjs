// Writes dist/read/index.html with the /read page already rendered, so search
// engines get the full text without running JavaScript.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const { render } = await import(pathToFileURL(resolve('dist-ssr/prerender.js')).href)
const html = readFileSync('dist/index.html', 'utf8')
const page = html
  .replace('<div id="root"></div>', `<div id="root">${render()}</div>`)
  .replace(/<title>.*<\/title>/, '<title>Lucas Ferreira, PE · Solutions Engineer at NoTraffic</title>')
  .replace('</head>', '    <link rel="canonical" href="https://lucaspedroferreira.vercel.app/read" />\n  </head>')
mkdirSync('dist/read', { recursive: true })
writeFileSync('dist/read/index.html', page)
rmSync('dist-ssr', { recursive: true, force: true })
console.log('prerendered dist/read/index.html')
