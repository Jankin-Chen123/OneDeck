import { _electron as electron } from 'playwright'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mycards-upgrade-'))
const pass = 'Test-password-123'
const old = 'Unit 7, Example Road, Example City 01234'
let app, p
const click = (name) => p.getByRole('button', { name, exact: true }).click()
async function start(version, product = 'MyCards') {
  app = await electron.launch({
    executablePath: path.resolve('release', version, 'win-unpacked', product + '.exe'),
    args: ['--user-data-dir=' + profile, '--disable-gpu'],
  })
  p = await app.firstWindow()
  p.setDefaultTimeout(15000)
  assert.equal(
    (await app.evaluate(({ app }) => app.getPath('userData'))).toLowerCase(),
    profile.toLowerCase(),
  )
}
try {
  await start('v1.1.0')
  await click('添加卡片')
  await p.getByPlaceholder('银行或品牌名称').fill('Migration Test')
  await p.getByPlaceholder('0000 0000 0000 0000').fill('4111111111111111')
  await p.locator('label').filter({ hasText: '账单地址' }).locator('input').fill(old)
  await click('下一步，设置主密码')
  await p.locator('.password input').first().fill(pass)
  await p.locator('.password input').last().fill(pass)
  await click('加密并保存卡片')
  await p.getByText('已在本机加密保存').waitFor()
  await app.close()
  await start('v1.2.0')
  await p.locator('.password input').fill(pass)
  await click('解锁卡包')
  await click('编辑卡片')
  await click('账单地址')
  assert.equal(await p.getByLabel('地址行 1', { exact: true }).inputValue(), old)
  await p.getByPlaceholder('Postal code').fill('A1B 2C3')
  await click('保存修改')
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await p.locator('summary').click()
  assert.equal(await p.locator('.bill-body strong').first().textContent(), old)
  assert.equal(await p.locator('.bill-body strong').last().textContent(), 'A1B 2C3')
  const backup = path.join(profile, 'legacy.mycards')
  await app.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({ filePath, canceled: false })
  }, backup)
  await click('设置')
  await click('导出加密备份')
  await p.getByText('已导出加密备份').waitFor()
  await app.close()
  await start('v1.2.1', 'OneDeck')
  await p.locator('.password input').fill(pass)
  await click('解锁卡包')
  await p.locator('.bank-title h2').getByText('Migration Test').waitFor()
  await app.close()
  const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  await start('v' + version, 'OneDeck')
  await p.locator('.password input').fill(pass)
  await click('解锁卡包')
  await p.locator('.bank-title h2').getByText('Migration Test').waitFor()
  await click('设置')
  const picker = p.locator('input[type=file]')
  assert.deepEqual((await picker.getAttribute('accept')).split(',').sort(), [
    '.mycards',
    '.onedeck',
  ])
  await picker.setInputFiles(backup)
  await p.locator('.password input').fill(pass)
  await click('确认替换并恢复')
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await p.locator('summary').click()
  assert.equal(await p.locator('.bill-body strong').first().textContent(), old)
  assert.equal(await p.locator('.bill-body strong').last().textContent(), 'A1B 2C3')
  console.log(
    'PASS MyCards 1.1.0 -> 1.2.0 -> OneDeck 1.2.1 -> current, unlock and legacy backup restore',
  )
} finally {
  if (app) await app.close().catch(() => {})
  if (profile.startsWith(path.join(os.tmpdir(), 'mycards-upgrade-')))
    fs.rmSync(profile, { recursive: true, force: true })
}
