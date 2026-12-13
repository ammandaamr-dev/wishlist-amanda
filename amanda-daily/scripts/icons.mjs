import { chromium } from 'playwright'
import fs from 'node:fs'
const b = await chromium.launch()
const p = await b.newPage()
for (const [src, out, size] of [['icon.svg', 'icon-192.png', 192], ['icon.svg', 'icon-512.png', 512], ['maskable.svg', 'maskable-512.png', 512], ['maskable.svg', 'apple-touch-icon.png', 180]]) {
  const svg = fs.readFileSync(`public/icons/${src}`, 'utf8')
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>html,body{margin:0;background:transparent}svg{width:${size}px;height:${size}px;display:block}</style>${svg}`)
  await p.screenshot({ path: `public/icons/${out}`, omitBackground: true })
}
await b.close()
