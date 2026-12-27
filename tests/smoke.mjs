import { _electron as electron } from 'playwright'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'onedeck-e2e-'))
const packaged = process.argv.includes('--packaged')
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const pass = 'Wallet-test-901',
  pan = '4111111111111111'
const wallet = path.join(profile, 'wallet.mycards')
const output = path.resolve('test-output')
fs.mkdirSync(output, { recursive: true })
let app, p
const button = (name) => p.getByRole('button', { name, exact: true })
const click = async (name) => button(name).click()
const shot = async (name) => {
  await p.waitForTimeout(380)
  await p.screenshot({ scale: 'css', path: path.join(output, name + '.png') })
}
const err = []
async function start() {
  const args = ['--user-data-dir=' + profile, '--disable-gpu']
  app = await electron.launch(
    packaged
      ? {
          args,
          executablePath: path.resolve('release', 'v' + version, 'win-unpacked', 'OneDeck.exe'),
        }
      : { args: ['.', ...args] },
  )
  p = await app.firstWindow()
  p.setDefaultTimeout(5000)
  await p.getByText('OneDeck', { exact: true }).waitFor()
  assert.equal(await p.title(), 'OneDeck · 我的卡包')
  assert.equal(await app.evaluate(({ app }) => app.getName()), 'OneDeck')
  p.on('pageerror', (e) => err.push(e.message))
  p.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 200))
  })
  assert.equal(
    (await app.evaluate(({ app }) => app.getPath('userData'))).toLowerCase(),
    profile.toLowerCase(),
  )
  await app.evaluate(
    ({ clipboard, dialog }, out) => {
      let fake = 'previous clipboard'
      clipboard.writeText = (s) => {
        fake = s
      }
      clipboard.readText = () => fake
      clipboard.clear = () => {
        fake = ''
      }
      dialog.showSaveDialog = async (_, options) => {
        if (!/^OneDeck-\d{4}-\d{2}-\d{2}\.onedeck$/.test(options.defaultPath))
          throw Error('Unexpected backup name')
        return { filePath: out, canceled: false }
      }
    },
    path.join(profile, 'test.onedeck'),
  )
}
async function unlock(password) {
  await p.locator('.password input').first().fill(password)
  await click('解锁卡包')
}
try {
  await start()
  await p.getByText('添加你的第一张卡片').waitFor()
  assert.equal(await p.locator('.title span').innerText(), '0')
  assert.equal(await p.locator('.slot, .grid button').count(), 0)
  assert(!fs.existsSync(wallet))
  await button('从备份恢复').waitFor()
  await shot('empty')
  await click('收藏')
  await p.getByText('还没有收藏的卡片').waitFor()
  await click('返回卡包')
  await click('添加卡片')
  await p.getByPlaceholder('银行或品牌名称').fill('Unsaved')
  await p.keyboard.press('Control+l')
  await p.getByText('添加你的第一张卡片').waitFor()
  await p.locator('.modal').waitFor({ state: 'hidden' })
  assert(!fs.existsSync(wallet))
  await click('素材库')
  await shot('library')
  await p.locator('.filters button').nth(1).click()
  await shot('brands')
  assert.equal(await p.locator('.logos .asset-tile').count(), 52)
  const broken = await p
    .locator('.logos img')
    .evaluateAll((all) =>
      all.filter((img) => !img.complete || !img.naturalWidth).map((img) => img.src),
    )
  assert.deepEqual(broken, [])
  await p
    .locator('.library')
    .screenshot({ path: path.join(output, 'all-brands.png'), scale: 'css' })
  await p.locator('.asset-tile').filter({ hasText: 'Bybit' }).first().click()
  assert.equal(await p.getByPlaceholder('银行或品牌名称').inputValue(), 'Bybit')
  await click('关闭')
  await click('卡包')
  await click('添加卡片')
  await p.getByPlaceholder('银行或品牌名称').fill('TestBank')
  await p.getByPlaceholder('0000 0000 0000 0000').fill(pan)
  await p.getByPlaceholder('卡面姓名（选填）').fill('SAMPLE')
  await p.getByPlaceholder('MM/YY').fill('1129')
  await p.locator('.fields .pass-input input').fill('123')
  await p.getByPlaceholder('如订阅、出差（选填）').fill('虚构示例')
  await p.locator('.editor input[type=file]').setInputFiles(path.resolve('public/art/forest.webp'))
  await p.locator('.crop').waitFor()
  await p.locator('.zoom input').press('ArrowRight')
  await click('使用图片')
  await p.getByText('自定义卡面', { exact: true }).waitFor()
  await p.locator('.logo-choice').click()
  await shot('chooser')
  await p.locator('.logo-search input[type=file]').setInputFiles(path.resolve('public/onedeck.svg'))
  await p.locator('.style-column .mark-upload img').waitFor()
  await shot('editor')
  await click('账单地址')
  await click('同持卡人')
  assert.equal(await p.getByLabel('账单全名', { exact: true }).inputValue(), 'SAMPLE')
  await p.getByLabel('国家或地区', { exact: true }).fill('泰国')
  await p.locator('.place-list .choice-item').filter({ hasText: 'Thailand' }).first().click()
  assert.equal(await p.getByLabel('国家或地区', { exact: true }).inputValue(), 'Thailand')
  await p.getByLabel('地址行 1', { exact: true }).fill('100 Example Road')
  await p.getByLabel('地址行 2', { exact: true }).fill('Unit 2')
  await p.getByPlaceholder('City', { exact: true }).fill('Example City')
  await p.getByLabel('省 / 州', { exact: true }).fill('Chon')
  await p.locator('.place-list .choice-item').filter({ hasText: 'Chon Buri' }).first().click()
  await p.getByPlaceholder('Postal code').fill('00123')
  await shot('billing')
  await click('卡片信息')
  assert.equal(await p.getByPlaceholder('银行或品牌名称').inputValue(), 'TestBank')
  await click('账单地址')
  assert.equal(await p.getByPlaceholder('Postal code').inputValue(), '00123')
  await click('下一步，设置主密码')
  await p.locator('.password input').first().fill(pass)
  await p.getByPlaceholder('再次输入主密码').fill(pass)
  await click('加密并保存卡片')
  await p.getByText('已在本机加密保存').waitFor()
  assert(!fs.readFileSync(wallet, 'utf8').includes('TestBank'))
  assert(!fs.readFileSync(wallet, 'utf8').includes(pan))
  assert.equal(await p.locator('.slot').count(), 1)
  await click('复制卡号')
  assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), pan)
  await click('显示卡号')
  await p.getByText('4111 1111 1111 1111', { exact: true }).waitFor()
  await click('复制持卡人')
  await app.evaluate(({ clipboard }) => clipboard.writeText('other text'))
  await p.evaluate(() => window.wallet.clear())
  assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), 'other text')
  await click('复制卡号')
  await click('锁定卡包 (Ctrl+L)')
  await p.locator('.password').waitFor()
  assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), '')
  await unlock('wrong-password')
  await p.getByText(/主密码不正确/).waitFor()
  await unlock(pass)
  await p.getByText('TestBank', { exact: true }).last().waitFor()
  await click('收藏卡片')
  await button('取消收藏').waitFor()
  await click('编辑卡片')
  await p.getByPlaceholder('银行或品牌名称').fill('Updated')
  await click('保存修改')
  await p.locator('.bank-title h2').getByText('Updated').waitFor()
  await click('设置')
  await click('导出加密备份')
  await p.getByText('已导出加密备份').waitFor()
  await click('关闭')
  await app.close()
  await start()
  await p.locator('.password').waitFor()
  await unlock(pass)
  await p.locator('.bank-title h2').getByText('Updated').waitFor()
  await p.locator('summary').click()
  await click('复制邮政编码')
  assert.equal(await app.evaluate(({ clipboard }) => clipboard.readText()), '00123')
  await click('复制完整地址')
  assert.equal(
    await app.evaluate(({ clipboard }) => clipboard.readText()),
    'SAMPLE\n100 Example Road\nUnit 2\nExample City, Chon Buri 00123\nThailand',
  )
  await p.locator('summary').click()
  await click('更多操作')
  await p.getByRole('menuitem', { name: '删除卡片' }).click()
  await click('确认删除')
  await p.getByText('添加你的第一张卡片').waitFor()
  await click('设置')
  await p.locator('input[type=file]').setInputFiles(path.join(profile, 'test.onedeck'))
  await p.locator('.password input').fill(pass)
  await click('确认替换并恢复')
  await p.locator('.bank-title h2').getByText('Updated').waitFor()
  await p.locator('.front .mark-upload img').waitFor()
  await p.locator('summary').click()
  assert.equal(await p.locator('.bill-body .row').count(), 7)
  await p.locator('summary').click()
  await click('素材库')
  await p.locator('.filters button').last().click()
  assert.equal(await p.locator('.asset-tile').count(), 2)
  await p
    .locator('.lib-upload input[type=file]')
    .first()
    .setInputFiles(path.resolve('public/brands/bitget.svg'))
  await p.getByLabel('素材名称').fill('New Brand')
  await click('保存到素材库')
  await p.getByText('New Brand', { exact: true }).waitFor()
  await click('添加卡片')
  await p.locator('.logo-choice').click()
  await click('New Brand')
  await p.locator('.style-column .mark-upload img').waitFor()
  await p.getByPlaceholder('0000 0000 0000 0000').fill('4242424242424242')
  await click('账单地址')
  await p.getByLabel('国家或地区', { exact: true }).fill('Benin')
  await p
    .locator('.place-list .choice-label')
    .filter({ hasText: /^Benin$/ })
    .click()
  await p.getByPlaceholder('City', { exact: true }).fill('Example City')
  await p.getByLabel('省 / 州', { exact: true }).fill('Iowa')
  await p.locator('.region-position .choice-item').filter({ hasText: 'Iowa' }).click()
  assert.equal(await p.getByLabel('国家或地区', { exact: true }).inputValue(), 'Benin')
  await click('保存卡片')
  await p.locator('.bank-title h2').getByText('New Brand').waitFor()
  await click('编辑卡片')
  await p.locator('.logo-choice').click()
  await click('隐藏标志')
  await click('保存修改')
  await p.locator('.modal').waitFor({ state: 'hidden' })
  assert.equal(await p.locator('.front .mark').count(), 0)
  await shot('two')
  await click('网格视图')
  assert.equal(await p.locator('.grid button').count(), 2)
  await shot('grid')
  await p.locator('.grid button').first().click()
  await p.locator('.front button').click()
  await p.locator('.turned').waitFor()
  await shot('back')
  await click('下一张')
  assert.equal(await p.locator('.bank-title h2').innerText(), 'Updated')
  await click('上一张')
  await click('更换卡面')
  await click('琉璃紫')
  await shot('art')
  await click('应用卡面')
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await p.locator('.search input').fill('1111')
  assert.equal(await p.locator('.bank-title h2').innerText(), 'Updated')
  await click('清除搜索')
  await click('设置')
  await click('修改主密码')
  await p.locator('.password input').fill(pass)
  await click('下一步')
  await p.getByText('设置新主密码', { exact: true }).waitFor()
  const newPass = 'Another-pass-342'
  await p.locator('.password input').first().fill(newPass)
  await p.locator('.password input').last().fill(newPass)
  await click('更新主密码')
  await p.getByText('主密码已更新').waitFor()
  await click('锁定卡包 (Ctrl+L)')
  await app.close()
  await start()
  await unlock(newPass)
  await p.locator('.bank-title h2').getByText('New Brand').waitFor()
  await p.locator('summary').click()
  await click('复制完整地址')
  assert.equal(
    await app.evaluate(({ clipboard }) => clipboard.readText()),
    'Example City, Iowa\nBenin',
  )
  await p.locator('summary').click()
  await click('素材库')
  await p.locator('.filters button').last().click()
  assert.equal(await p.locator('.asset-tile').count(), 3)
  assert.deepEqual(err, [])
  console.log(
    'PASS: empty first launch, 7-part billing, country lookup, province lookup, cross-country billing, leading zero, copy fields, restore, deck, flip, grid, gallery, search, change skin, 52 logos, preset to card, local art crop, SVG upload and reuse, password change, new vault, ciphertext, copy/clear, lock, wrong password, unlock, favorite, edit, backup, restart, delete, restore',
  )
} catch (e) {
  if (p && !p.isClosed()) {
    console.log((await p.locator('body').innerText()).slice(-500), err)
    await shot('failure')
  }
  throw e
} finally {
  if (app) await app.close().catch(() => {})
  if (profile.startsWith(path.join(os.tmpdir(), 'onedeck-e2e-')))
    fs.rmSync(profile, { recursive: true, force: true })
}
