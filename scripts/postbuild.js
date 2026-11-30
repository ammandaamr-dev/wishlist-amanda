import fs from 'node:fs'
const dist = new URL('../dist/', import.meta.url)
// GitHub Pages: rotas como /admin caem no 404.html, que é o próprio app
fs.copyFileSync(new URL('index.html', dist), new URL('404.html', dist))
const sw = new URL('sw.js', dist)
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__BUILD_ID__', Date.now().toString(36)))
fs.writeFileSync(new URL('.nojekyll', dist), '')
