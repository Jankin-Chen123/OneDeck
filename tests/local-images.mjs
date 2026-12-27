import { _electron as electron } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import sharp from 'sharp'

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'onedeck-images-'))
const requests = []
const probe = http.createServer((req, res) => {
  requests.push(req.url)
  res.end('unexpected request')
})
let app
try {
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + probe.address().port + '/test'
  const args = ['--user-data-dir=' + profile, '--disable-gpu']
  app = await electron.launch(
    process.argv[2]
      ? { executablePath: path.resolve(process.argv[2]), args }
      : { args: ['.', ...args] },
  )
  const p = await app.firstWindow()
  p.setDefaultTimeout(6000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  const button = (name) => p.getByRole('button', { name, exact: true })
  await button('素材库').click()
  assert.match(
    await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'),
    /connect-src 'none'/,
  )
  // Prove the session also blocks a real listening endpoint independently of the page's CSP.
  const blocked = await app.evaluate(async ({ session }, target) => {
    try {
      await session.defaultSession.fetch(target)
      return false
    } catch {
      return true
    }
  }, url)
  assert.equal(blocked, true)
  await p.locator('.image-guide summary').click()
  await p
    .locator('.image-guide')
    .getByText(/1440 × 908.*15 MB/)
    .waitFor()
  await p
    .locator('.image-guide')
    .getByText(/900 × 420.*8 MB/)
    .waitFor()
  const files = p.locator('.lib-upload input[type=file]')
  const art = files.last(),
    logo = files.first()
  const file = (buffer, name = 'demo.png', mimeType = 'image/png') => ({ name, mimeType, buffer })
  await art.setInputFiles(file(Buffer.from('abc'), 'invalid.gif', 'image/gif'))
  await p.getByText(/卡面仅支持/).waitFor()
  const oversized = (mb) => {
    const name = path.join(profile, 'large-' + mb + '.png')
    fs.writeFileSync(name, '')
    fs.truncateSync(name, mb * 1024 * 1024 + 1)
    return name
  }
  await logo.setInputFiles(oversized(8))
  await p.getByText(/Logo不能超过 8 MB/).waitFor()
  await art.setInputFiles(oversized(15))
  await p.getByText(/卡面不能超过 15 MB/).waitFor()
  await art.setInputFiles(file(Buffer.from('invalid')))
  await p.getByText(/无法读取图片/).waitFor()

  const png = (width, height) =>
    sharp({ create: { width, height, channels: 4, background: '#D97352' } })
      .png()
      .toBuffer()
  const portrait = await sharp('public/art/forest.webp').resize(360, 640).png().toBuffer()
  await art.setInputFiles(file(portrait))
  await p.getByText(/细节可能模糊/).waitFor()
  assert.equal(await button('保留全图').getAttribute('aria-pressed'), 'true')
  const canvas = p.locator('.crop')
  assert.deepEqual(await canvas.evaluate((c) => [c.width, c.height]), [1440, 908])
  fs.mkdirSync('test-output', { recursive: true })
  await p.locator('.modal').screenshot({ path: 'test-output/portrait-fit.png', scale: 'css' })
  await button('铺满卡面').click()
  await p.getByLabel('图片缩放').press('ArrowRight')
  await canvas.press('ArrowUp')
  await button('重置').click()
  await button('保留全图').click()
  await button('使用图片').click()
  assert.match(await p.locator('.asset-preview').getAttribute('style'), /data:image\/webp;base64,/)
  await button('关闭').click()
  await art.setInputFiles(file(await png(2000, 260)))
  await canvas.waitFor()
  assert.equal(await button('保留全图').getAttribute('aria-pressed'), 'true')
  await button('关闭').click()
  await art.setInputFiles(file(await png(1600, 960)))
  await canvas.waitFor()
  assert.equal(await button('铺满卡面').getAttribute('aria-pressed'), 'true')
  await button('关闭').click()
  const mark = p.locator('.asset-preview img')
  const checkLogo = async (input, size) => {
    await logo.setInputFiles(input)
    await mark.waitFor()
    const src = await mark.getAttribute('src')
    assert.match(src, /^data:image\/webp;base64,/)
    const { width, height, hasAlpha } = await sharp(
      Buffer.from(src.split(',')[1], 'base64'),
    ).metadata()
    assert.deepEqual([width, height], size)
    await button('关闭').click()
    return hasAlpha
  }
  await checkLogo(file(await png(1800, 400)), [900, 200])
  await checkLogo(file(await png(80, 80)), [80, 80])
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><image href="' +
    url +
    '" width="32" height="32"/><circle cx="16" cy="16" r="10" fill="blue"/></svg>'
  assert.equal(
    await checkLogo(file(Buffer.from(svg), 'sample.svg', 'image/svg+xml'), [420, 420]),
    true,
  )
  assert.deepEqual(requests, [])
  assert.deepEqual(errors, [])
  console.log(
    'PASS offline session, image limits, invalid files, full-image fit, crop, WebP, transparent SVG and logo scaling',
  )
} finally {
  probe.close()
  if (app) await app.close()
  if (profile.startsWith(path.join(os.tmpdir(), 'onedeck-images-')))
    fs.rmSync(profile, { recursive: true, force: true })
}
