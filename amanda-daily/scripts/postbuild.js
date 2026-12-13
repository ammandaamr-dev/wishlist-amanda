import fs from 'node:fs'
const dist = new URL('../dist/', import.meta.url)
const sw = new URL('sw.js', dist)
fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('__BUILD_ID__', Date.now().toString(36)))
