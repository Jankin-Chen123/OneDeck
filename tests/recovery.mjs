import { chromium, _electron as electron } from 'playwright'
import { preview } from 'vite'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'

const pass = 'Initial-Test-123'
const next = 'Changed-Test-456'
const bank = 'Recovery Sample'
const errors = []
const watch = (p) => {
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
const lock = (p) => click(p, '锁定卡包 (Ctrl+L)')
const ready = (p) => p.locator('.bank-title h2').getByText(bank).waitFor()
const info = [
  ['姓名', '小明'],
  ['出生日期', '2006/2/3'],
]
const updatedInfo = [
  ['姓名', '小林'],
  ['自定义提示', 'sunday on the lake'],
]
async function editFields(p, entries = info) {
  for (const [i, [name, value]] of entries.entries()) {
    await p.getByLabel('字段名 ' + (i + 1), { exact: true }).fill(name)
    await p.getByLabel('字段值 ' + (i + 1), { exact: true }).fill(value)
  }
}
async function saved(p) {
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await ready(p)
}
async function create(p, recovery) {
  await click(p, '添加卡片')
  await p.getByPlaceholder('银行或品牌名称').fill(bank)
  await p.getByPlaceholder('0000 0000 0000 0000').fill('4111111111111111')
  if (!recovery) {
    await p
      .locator('.editor input[type=file]')
      .first()
      .setInputFiles(path.resolve('public/art/forest.webp'))
    await click(p, '使用图片')
    await p.getByText('自定义卡面', { exact: true }).waitFor()
    await click(p, '账单地址')
    await p.getByPlaceholder('Postal code').fill('00123')
  }
  await click(p, '下一步，设置主密码')
  await newPassword(p, pass)
  if (recovery) {
    await p.getByRole('checkbox').check()
    await editFields(p)
  }
  await click(p, '加密并保存卡片')
  await ready(p)
}
async function newPassword(p, value) {
  await p.getByPlaceholder('至少 10 位，请妥善保管').fill(value)
  await p.getByPlaceholder('再次输入主密码').fill(value)
}
async function unlock(p, value) {
  await p.getByPlaceholder('输入主密码', { exact: true }).fill(value)
  await click(p, '解锁卡包')
}
async function fillReset(p, entries = info) {
  const fields = p.locator('.recovery-fields')
  for (const [name, value] of entries) {
    await fields.getByLabel(name, { exact: true }).fill(value)
  }
  await newPassword(p, next)
}
async function desktop() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'onedeck-recovery-'))
  const read = () => fs.readFileSync(path.join(profile, 'wallet.mycards'), 'utf8')
  const args = ['--user-data-dir=' + profile, '--disable-gpu']
  const exe = process.argv[2]
  const app = await electron.launch(
    exe ? { executablePath: path.resolve(exe), args } : { args: ['.', ...args] },
  )
  try {
    const p = await app.firstWindow()
    watch(p)
    assert.equal(
      (await app.evaluate(({ app }) => app.getPath('userData'))).toLowerCase(),
      profile.toLowerCase(),
    )
    await create(p, false)
    const original = read()
    assert.equal(JSON.parse(original).v, 1)
    await lock(p)
    await click(p, '忘记密码？')
    await click(p, '返回解锁')
    await unlock(p, pass)
    await click(p, '设置')
    await click(p, '设置辅助信息')
    await p.locator('.modal .pass-input input').fill('wrong password')
    await click(p, '添加字段')
    assert.equal(await p.locator('.recovery-row').count(), 3)
    await click(p, '删除字段 3')
    await editFields(p, [
      ['姓名', '小明'],
      [' 姓名 ', '2006/2/3'],
    ])
    await click(p, '保存辅助信息')
    await p.getByText('字段名不能重复').waitFor()
    await editFields(p)
    await click(p, '保存辅助信息')
    await p.getByText(/主密码不正确/).waitFor()
    assert.equal(read(), original)
    await p.locator('.modal .pass-input input').fill(pass)
    await click(p, '保存辅助信息')
    await saved(p)
    await click(p, '收藏卡片')
    await button(p, '取消收藏').waitFor()
    const backup = read()
    assert.equal(JSON.parse(backup).v, 3)
    assert.deepEqual(JSON.parse(backup).recovery.fields, ['姓名', '出生日期'])
    for (const secret of ['小明', '2006/2/3', pass, bank, '4111111111111111'])
      assert(!backup.includes(secret))
    await p.reload()
    await click(p, '忘记密码？')
    await fillReset(p, [info[0], ['出生日期', '2006/2/4']])
    await click(p, '重设主密码并解锁')
    await p.getByText(/辅助信息不匹配/).waitFor()
    assert.equal(read(), backup)
    await fillReset(p)
    await click(p, '关闭')
    assert.equal(read(), backup)
    await click(p, '忘记密码？')
    await fillReset(p)
    await p.keyboard.press('Control+l')
    await p.locator('.modal').waitFor({ state: 'hidden' })
    assert.equal(read(), backup)
    await click(p, '忘记密码？')
    await fillReset(p, [['姓名', ' 小明 '], info[1]])
    const tempFile = path.join(profile, 'wallet.mycards.tmp')
    fs.mkdirSync(tempFile)
    await click(p, '重设主密码并解锁')
    await p.getByText(/保存失败/).waitFor()
    assert.equal(read(), backup)
    fs.rmdirSync(tempFile)
    await click(p, '重设主密码并解锁')
    await saved(p)
    await button(p, '取消收藏').waitFor()
    const updated = read()
    assert.notEqual(JSON.parse(updated).salt, JSON.parse(backup).salt)
    await lock(p)
    await unlock(p, pass)
    await p.getByText(/主密码不正确/).waitFor()
    await unlock(p, next)
    await ready(p)
    await p.locator('summary').click()
    await p.locator('.bill-body').getByText('00123', { exact: true }).waitFor()
    await click(p, '素材库')
    await p.locator('.filters button').last().click()
    assert.equal(await p.locator('.asset-tile').count(), 1)
    await click(p, '卡包')
    await click(p, '设置')
    await click(p, '管理辅助信息')
    assert.equal(await p.getByLabel('字段值 1', { exact: true }).inputValue(), '')
    await p.locator('.modal .pass-input input').fill(next)
    await editFields(p, updatedInfo)
    await click(p, '保存辅助信息')
    await saved(p)
    const changed = read()
    await lock(p)
    await click(p, '忘记密码？')
    await fillReset(p, [
      ['姓名', '小明'],
      ['自定义提示', '2006/2/3'],
    ])
    await click(p, '重设主密码并解锁')
    await p.getByText(/辅助信息不匹配/).waitFor()
    assert.equal(read(), changed)
    await fillReset(p, updatedInfo)
    await click(p, '重设主密码并解锁')
    await saved(p)
    await click(p, '设置')
    await p.locator('.modal input[type=file]').setInputFiles({
      name: 'sample.onedeck',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(backup),
    })
    await click(p, '使用辅助信息重设备份密码')
    await fillReset(p)
    await click(p, '确认恢复并重设主密码')
    await saved(p)
    await button(p, '取消收藏').waitFor()
    await click(p, '设置')
    await click(p, '管理辅助信息')
    await p.locator('.modal .pass-input input').fill(next)
    await p.getByRole('checkbox').uncheck()
    await click(p, '确认移除辅助信息')
    await saved(p)
    assert.equal(JSON.parse(read()).v, 1)
    await lock(p)
    await click(p, '忘记密码？')
    await click(p, '返回解锁')
    await unlock(p, next)
    await ready(p)
    console.log(
      'PASS Electron custom fields, validation, cancel, write failure, reset, edits, backup, removal',
    )
  } finally {
    await app.close()
    fs.rmSync(profile, { recursive: true, force: true })
  }
}
async function browser() {
  const server = await preview({ preview: { port: 4317, host: '127.0.0.1', strictPort: true } })
  const b = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 760 } })
    const p = await ctx.newPage()
    watch(p)
    await p.goto('http://127.0.0.1:4317')
    await create(p, true)
    const stale = await ctx.newPage()
    await stale.goto(p.url())
    await unlock(stale, pass)
    await ready(stale)
    await click(p, '设置')
    await click(p, '修改主密码')
    await p.locator('.modal .password input').fill(pass)
    await click(p, '下一步')
    await newPassword(p, 'Another-test-789')
    await editFields(p)
    await click(p, '更新主密码')
    await saved(p)
    await p.reload()
    await click(p, '忘记密码？')
    await fillReset(p)
    await click(p, '重设主密码并解锁')
    await saved(p)
    await click(stale, '收藏卡片')
    await stale.getByText(/保存失败/).waitFor()
    await p.reload()
    await unlock(p, next)
    await ready(p)
    console.log('PASS Edge creation, password change, recovery, stale tab protection')
  } finally {
    await b.close()
    await server.close()
  }
}
await desktop()
if (!process.argv[2]) await browser()
assert.deepEqual(errors, [])
