import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { allCountries } from 'country-region-data'
import { iso31661, iso31662 } from 'iso-3166'
import { Converter } from 'opencc-js'

// Only this maintenance command uses the network. The checked-in snapshot is
// enough for development, packaging and the offline Electron application.
async function subdivisions(lang, sha256) {
  const url = 'https://raw.githubusercontent.com/unicode-org/cldr/release-49/common/subdivisions/'
  const response = await fetch(url + lang + '.xml')
  if (!response.ok) throw Error(lang + ': HTTP ' + response.status)
  const xml = await response.text()
  if (createHash('sha256').update(xml).digest('hex') !== sha256) {
    throw Error('Review the changed CLDR source before updating ' + lang)
  }
  const rows = xml.matchAll(/<subdivision type="(\w+)"[^>]*>([^<]+)<\/subdivision>/g)
  return new Map(
    Array.from(rows, ([, key, name]) => [
      key.toUpperCase(),
      name.replaceAll('&amp;', '&').replace(/[²³]$/, '').trim(),
    ]),
  )
}
const [en, zh] = await Promise.all([
  subdivisions('en', '637705773cb923d63bf71abaf05e6246fd853ef98f143bd9796b11d2c5ac10c0'),
  subdivisions('zh', '4f875ffc235cba7c97092c95e4ccebb9805457bec159e37e0ef4b64abeda4cb8'),
])
const simplified = Converter({ from: 'tw', to: 'cn' })
const legacy = new Map(allCountries.map(([, code, regions]) => [code, regions]))
const grouped = Map.groupBy(iso31662, ({ code }) => code.slice(0, 2))

// Exclude island groups, aggregate UK codes and historic districts.
const omit = new Set([
  'ID-JW',
  'ID-KA',
  'ID-ML',
  'ID-NU',
  'ID-PP',
  'ID-SL',
  'ID-SM',
  'GB-EAW',
  'GB-GBN',
  'GB-UKM',
  'LU-D',
  'LU-G',
  'LU-L',
  'GH-BA',
])
const labels = {
  'EE-84': 'Viljandi County',
  'EE-899': 'Viljandi Parish',
  'EE-663': 'Rakvere Parish',
  'EE-796': 'Tartu Parish',
  'EE-917': 'Võru Parish',
  'PH-COM': 'Davao de Oro',
  'GB-LND': 'London',
  'TH-20': 'Chon Buri',
  'IN-CG': 'Chhattisgarh',
  'IN-TS': 'Telangana',
  'IN-UK': 'Uttarakhand',
  'BJ-AK': 'Atacora',
  'BJ-KO': 'Couffo',
  'TW-CYI': 'Chiayi City',
  'TW-CYQ': 'Chiayi County',
  'TW-HSQ': 'Hsinchu County',
  'TW-HSZ': 'Hsinchu City',
  'GB-PTE': 'Peterborough',
  'NZ-MBH': 'Marlborough',
  'US-DC': 'District of Columbia',
  'US-VI': 'Virgin Islands',
  'ID-PE': 'Papua Pegunungan',
}
const chinese = {
  'CN-TW': '台湾省',
  'TW-CYI': '嘉义市',
  'TW-CYQ': '嘉义县',
  'US-IA': '爱荷华州',
  'BJ-AL': '阿利博里省',
  'BJ-DO': '栋加省',
  'BJ-LI': '滨海省',
}
const aliases = {
  'TW-CYI': ['嘉義市'],
  'TW-CYQ': ['嘉義縣'],
  'IN-CG': ['CT'],
  'IN-OD': ['OR'],
  'IN-TS': ['TG'],
  'IN-UK': ['UT'],
  'FR-973': ['French Guiana'],
  'FR-20R': ['COR'],
  'US-IA': ['lowa', '爱荷华', '艾奥瓦州'],
  'US-CA': ['加州'],
  'US-NY': ['纽约'],
  'BJ-LI': ['沿海省'],
  'BJ-DO': ['峡谷省'],
  'BJ-AL': ['阿黎博里省'],
  'PH-00': ['Metro Manila', 'NCR'],
  'GB-LND': ['City of London'],
}
const extras = {
  GB: [['Greater London', '', '大伦敦']],
  HK: [
    ['Hong Kong Island', '', '香港岛'],
    ['Kowloon', '', '九龙'],
    ['New Territories', '', '新界'],
  ],
  MO: [
    ['Macao Peninsula', '', '澳门半岛'],
    ['Taipa', '', '氹仔'],
    ['Coloane', '', '路环'],
    ['Cotai', '', '路氹城'],
  ],
  SJ: [
    ['Svalbard', '', '斯瓦尔巴群岛'],
    ['Jan Mayen', '', '扬马延岛'],
  ],
}

function regionsFor(country) {
  const previous = legacy.get(country) ?? []
  const official = grouped.get(country) ?? []
  const rows = []
  for (const { code, name: native } of official) {
    const short = code.slice(3)
    if (omit.has(code) || (country === 'DK' && short.length === 3)) continue
    const key = country + short
    const english = code === 'UG-331' ? undefined : en.get(key)
    const original = ['TW-CYI', 'TW-CYQ'].includes(code) ? '' : (zh.get(key) ?? '')
    const local = chinese[code] ?? simplified(original)
    // Some old data uses different codes for unrelated places. Never join
    // those by code, or attach an old city name to a different county.
    const old = previous.find(([, c]) => c === short || c === code)?.[0]
    const keep = [
      'AU',
      'BR',
      'CA',
      'CN',
      'DE',
      'FR',
      'GB',
      'IN',
      'IT',
      'JP',
      'MY',
      'NZ',
      'US',
    ].includes(country)
    const name =
      labels[code] ?? (keep && old ? old : country === 'NP' ? native : (english ?? native))
    const terms = new Set([
      native,
      english,
      (keep || country === 'BJ') && old,
      original,
      ...(aliases[code] ?? []),
    ])
    if (country === 'TW') terms.delete(english)
    rows.push([name, short, local, ...[...terms].filter((t) => t && t !== name && t !== local)])
  }

  // Retain postal destinations (e.g. US military mail) and lists for
  // territories without an ISO 3166-2 table.
  for (const [name, code] of previous) {
    if (official.length && !['US', 'GB', 'KI', 'MU', 'UM', 'AG'].includes(country)) continue
    if (rows.some(([n, c]) => n === name || (c && c === code && country !== 'AG'))) continue
    rows.push([name, code === 'undefined' || country === 'AG' ? '' : (code ?? ''), ''])
  }
  rows.push(...(extras[country] ?? []))
  return rows.sort(([a], [b]) => a.localeCompare(b, 'en'))
}

const countries = [...iso31661, { alpha2: 'XK', alpha3: '', name: 'Kosovo' }]
const data = countries.map(({ alpha2, alpha3, name }) => {
  const regions = regionsFor(alpha2)
  const names = new Set(regions.map((r) => r[0]))
  if (names.size !== regions.length) {
    throw Error(
      'Duplicate region names in ' +
        alpha2 +
        ': ' +
        regions.filter(([n], i) => regions.findIndex(([a]) => a === n) !== i),
    )
  }
  return { code: alpha2, alpha3, name, regions }
})
const json = '[\n' + data.map((country) => JSON.stringify(country)).join(',\n') + '\n]\n'
await writeFile(new URL('../src/regions.json', import.meta.url), json)
console.log(
  data.length,
  'countries and territories,',
  data.flatMap((c) => c.regions).length,
  'options',
)
