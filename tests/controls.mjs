import { preview } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const server = await preview({ preview: { port: 4293, host: '127.0.0.1', strictPort: true } })
const b = await chromium.launch({ channel: 'msedge', headless: true })
const p = await b.newPage({ viewport: { width: 1366, height: 850 } })
p.setDefaultTimeout(3500)
const selector = (label) => p.locator('.choice[aria-label="' + label + '"]')
const button = (name) => p.getByRole('button', { name, exact: true })
const shot = async (name) => {
  await p.waitForTimeout(300)
  await p.screenshot({ path: 'test-output/' + name + '.png' })
}
const choose = async (text) => p.locator('.choice-item').filter({ hasText: text }).first().click()
const problems = []
p.on('pageerror', (e) => problems.push(e.message))
try {
  await p.goto('http://127.0.0.1:4293')
  await button('添加卡片').click()
  await p.getByPlaceholder('银行或品牌名称').click()
  await p.locator('.issuer-list .choice-item').first().waitFor()
  await shot('issuer')
  await p.getByPlaceholder('银行或品牌名称').fill('Bitg')
  await choose('Bitget Wallet')
  assert.equal(await p.getByPlaceholder('银行或品牌名称').inputValue(), 'Bitget Wallet')
  await selector('卡组织').click()
  await shot('network')
  await choose('Mastercard')
  await selector('卡片类型').click()
  await shot('kind')
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(240)
  assert.match(await selector('卡片类型').innerText(), /借记卡/)
  await button('账单地址').click()
  const country = p.getByLabel('国家或地区', { exact: true })
  const region = p.getByLabel('省 / 州', { exact: true })
  const options = p.locator('.region-position .choice-item')
  await country.fill('贝宁')
  await choose('Benin')
  await region.click()
  await options.first().waitFor()
  assert.deepEqual(await options.locator('.choice-label').allTextContents(), [
    'Alibori',
    'Atacora',
    'Atlantique',
    'Borgou',
    'Collines',
    'Couffo',
    'Donga',
    'Littoral',
    'Mono',
    'Ouémé',
    'Plateau',
    'Zou',
  ])
  await options.last().scrollIntoViewIfNeeded()
  await options.last().click()
  assert.equal(await region.inputValue(), 'Zou')
  for (const [query, expected] of [
    ['Kouffo', 'Couffo'],
    ['oueme', 'Ouémé'],
    ['BJ-AK', 'Atacora'],
  ]) {
    await region.fill(query)
    await choose(expected)
    assert.equal(await region.inputValue(), expected)
  }
  await region.fill('lowa')
  await options.filter({ hasText: 'Iowa' }).filter({ hasText: '美国' }).waitFor()
  await shot('region-cross-country')
  await choose('Iowa')
  assert.equal(await region.inputValue(), 'Iowa')
  assert.equal(await country.inputValue(), 'Benin')
  await country.fill('USA')
  await choose('United States')
  await region.fill('爱荷华')
  await options.filter({ hasText: 'Iowa' }).filter({ hasText: '爱荷华州' }).click()
  assert.equal(await region.inputValue(), 'Iowa')
  await country.fill('PH')
  await choose('Philippines')
  await region.fill('宿雾')
  await choose('Cebu')
  assert.equal(await region.inputValue(), 'Cebu')
  await region.fill('Example custom region')
  await p.getByPlaceholder('Postal code').click()
  assert.equal(await region.inputValue(), 'Example custom region')
  await button('关闭').click()
  await button('设置').click()
  await selector('闲置自动锁定').click()
  await shot('timeout')
  await choose('10 分钟')
  await p.waitForTimeout(250)
  assert.equal(await p.evaluate(() => localStorage.timeout), '10')
  await button('关闭').click()
  await button('素材库').click()
  await button('浮世之浪').click()
  await p.getByPlaceholder('银行或品牌名称').waitFor()
  await shot('new-card-art')
  await p.getByPlaceholder('银行或品牌名称').fill('Infini')
  await p.getByPlaceholder('0000 0000 0000 0000').fill('4111111111111111')
  await button('下一步，设置主密码').click()
  await p.getByPlaceholder('至少 10 位，请妥善保管').fill('Example-test-123')
  await p.getByPlaceholder('再次输入主密码').fill('Example-test-123')
  await button('加密并保存卡片').click()
  await p.locator('.front').waitFor()
  await button('素材库').click()
  await button('琉璃紫').click()
  await selector('应用到').click()
  await shot('target')
  await choose('Infini')
  await button('应用卡面').click()
  await p.locator('.front .mark-infini').waitFor()
  await p.setViewportSize({ width: 390, height: 844 })
  await button('添加卡片').click()
  await selector('卡组织').click()
  await shot('mobile-dropdown')
  const rect = await p.locator('.float-surface').last().boundingBox()
  assert.ok(rect.x >= 0 && rect.x + rect.width <= 390)
  assert.deepEqual(problems, [])
  console.log(
    'PASS country and region search, cross-country selection, free text, issuer, network, kind (keyboard), timeout, target, mobile fit',
  )
} catch (e) {
  await shot('controls-error')
  console.log(problems)
  throw e
} finally {
  await b.close()
  await server.close()
}
