import { chromium } from 'playwright'
import { preview } from 'vite'
import fs from 'node:fs'
fs.mkdirSync('test-output', { recursive: true })
const b = await chromium.launch({ channel: 'msedge', headless: true })
const p = await b.newPage()
p.on('pageerror', (e) => console.log(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 300))
})
const server = await preview({ preview: { host: '127.0.0.1', port: 4287 } })
await p.goto('http://127.0.0.1:4287')
for (const [width, height] of [
  [1440, 940],
  [1280, 800],
  [390, 844],
]) {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(700)
  await p.screenshot({ path: 'test-output/' + width + '.png', fullPage: true })
}
await b.close()
server.httpServer.close()
