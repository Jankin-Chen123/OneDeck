import data from './regions.json'

const zh = new Intl.DisplayNames(['zh-Hans'], { type: 'region' })
const en = new Intl.DisplayNames(['en'], { type: 'region' })
const aliases: Record<string, string[]> = {
  GB: ['UK', 'Britain'],
  US: ['美国', '美利坚合众国'],
  CN: ['中国大陆', '中华人民共和国'],
  HK: ['香港'],
  MO: ['澳门', 'Macau'],
  TW: ['台湾'],
  AE: ['UAE'],
}
const simplify = (value: string) =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\p{M}\s\p{Pd}.'’]/gu, '')
    .replaceAll('đ', 'd')

function place(name: string, code: string, local: string, other: string[], country = '') {
  const keys = [name, code, local, ...other].filter(Boolean).map(simplify)
  const fullCode = country && code ? (country + code).toLowerCase() : ''
  return { name, code, local, keys, country, fullCode }
}
export type Place = ReturnType<typeof place>

export const countries = data
  .map(({ name, code, alpha3, regions }) => {
    const country = place(en.of(code) ?? name, code, zh.of(code) ?? name, [
      alpha3,
      name,
      ...(aliases[code] ?? []),
    ])
    return {
      ...country,
      regions: regions.map(([title, short, local, ...other]) =>
        place(title, short, local, other, code),
      ),
    }
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))

const allRegions = countries.flatMap((c) => c.regions)
export const countryLabels = new Map(countries.map((c) => [c.code, c.local]))
export function findCountry(value: string) {
  const q = simplify(value)
  return (
    countries.find((c) => c.code.toLowerCase() === q) ?? countries.find((c) => c.keys.includes(q))
  )
}

export function searchPlaces(items: Place[], query: string, world: boolean) {
  const q = simplify(query)
  if (!q) return { matches: items, global: false }
  const score = (item: Place) => {
    if (item.code.toLowerCase() === q || item.fullCode === q) return 3
    if (item.keys.includes(q)) return 2
    return item.keys.some((key) => key.startsWith(q)) ? 1 : 0
  }
  const matches = items.filter(
    (item) => item.keys.some((key) => key.includes(q)) || item.fullCode === q,
  )
  const global = !world && !matches.length && q.length >= 2
  if (global) {
    // Issuers sometimes supply a region outside the selected country.
    // Only suggest close matches, and never change the user's country.
    const minimum = q.length > 2 || /\p{Script=Han}/u.test(q) ? 1 : 2
    for (const region of allRegions) if (score(region) >= minimum) matches.push(region)
  }
  matches.sort((a, b) => score(b) - score(a))
  return { matches, global }
}
