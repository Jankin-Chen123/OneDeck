export interface Card {
  id: string
  logo?: string
  bank: string
  holder: string
  number: string
  expiry: string
  cvv: string
  type: string
  network: string
  art: string
  favorite: boolean
  note: string
  address: string
  billing?: Billing
}
export const schemes = ['Visa', 'Mastercard', '银联', 'American Express', 'JCB', 'Discover', '其他']
export const types = ['信用卡', '借记卡', '预付卡', '虚拟卡']
export const demo: Card[] = [
  ['Bybit', '5555555555552018', 'm0', 'Mastercard', '信用卡'],
  ['KAST', '4111111111118320', 'glass', 'Visa', '虚拟卡'],
  ['Gate', '5555555555556291', 'dune', 'Mastercard', '信用卡'],
  ['Infini', '4111111111113568', 'forest', 'Visa', '借记卡'],
  ['Bitget', '4111111111114829', 'tide', 'Visa', '虚拟卡'],
].map(([bank, number, art, network, type], i) => ({
  bank,
  number,
  art,
  network,
  type,
  id: String(i),
  holder: 'LI MING',
  expiry: ['12/29', '03/31', '08/30', '10/30', '09/29'][i],
  cvv: ['215', '832', '106', '375', '682'][i],
  favorite: i === 4,
  address: '',
  note: '',
}))
export function emptyCard(art = 'tide'): Card {
  return {
    id: crypto.randomUUID(),
    bank: '',
    number: '',
    network: 'Visa',
    type: '信用卡',
    holder: '',
    cvv: '',
    expiry: '',
    art,
    favorite: false,
    note: '',
    address: '',
  }
}
export const grouped = (v: string) => v.replace(/(.{4})(?=.)/g, '$1 ')
export const masked = (v: string) => '••••  ••••  ••••  ' + v.slice(-4)
export const artworks = [
  ['tide', '浮世之浪'],
  ['silk', '曜石银丝'],
  ['glass', '琉璃紫'],
  ['dune', '落日沙丘'],
  ['forest', '松间雾'],
  ['m0', '熔金'],
  ['m1', '冰川之心'],
  ['m2', '钴蓝棱镜'],
  ['m3', '流萤'],
  ['m4', '碳纤维'],
  ['m5', '液态银'],
  ['m6', '霓虹'],
  ['m7', '日耀'],
  ['m8', '幻彩折射'],
  ['s0', '樱落富士'],
  ['s1', '极地星光'],
  ['s2', '东京夜雨'],
  ['s3', '锦鲤'],
  ['s4', '漫游星际'],
  ['s5', '暮色云海'],
  ['s6', '金箔银杏'],
  ['s7', '千里江山'],
  ['s8', '棕榈日落'],
  ['aurora', '极光'],
  ['pearl', '玫瑰珍珠'],
  ['cosmos', '星轨'],
  ['ink', '深海蓝'],
  ['coal', '石墨黑'],
  ['berry', '蔓越莓'],
  ['pine', '孔雀绿'],
]
const colors: Record<string, string> = {
  aurora:
    'radial-gradient(ellipse at 90% 110%,#8effc6,transparent 51%),radial-gradient(ellipse at 87% 3%,#619bff,transparent 55%),linear-gradient(135deg,#121747,#593ec5)',
  pearl:
    'radial-gradient(ellipse at 103% 90%,#ffedb3,transparent 50%),radial-gradient(ellipse at 100% 0%,#ff87a1,transparent 60%),linear-gradient(110deg,#732557,#e783b1)',
  cosmos:
    'repeating-radial-gradient(ellipse at 100% 135%,#ffdea838 0 1px,transparent 2px 3.3%),linear-gradient(140deg,#150f28,#453365 75%,#926374)',
  ink: 'linear-gradient(125deg,#172960,#2160b0)',
  coal: 'linear-gradient(135deg,#393c45,#121317)',
  berry: 'linear-gradient(135deg,#b02957,#6f162f)',
  pine: 'linear-gradient(135deg,#136768,#063b3c)',
}
export function artStyle(id: string) {
  const image = id.startsWith('data:image/webp;base64,')
    ? 'url("' + id + '")'
    : colors[id] || 'url("./art/' + (artworks.some((a) => a[0] === id) ? id : 'tide') + '.webp")'
  return { backgroundImage: image }
}
export type Billing = {
  fullName: string
  country: string
  line1: string
  line2: string
  city: string
  region: string
  postalCode: string
}
export const billingKeys = [
  'fullName',
  'country',
  'line1',
  'line2',
  'city',
  'region',
  'postalCode',
] as const
export const billingLabels = {
  fullName: '账单全名',
  country: '国家或地区',
  line1: '地址行 1',
  line2: '地址行 2',
  city: '城市',
  region: '省 / 州',
  postalCode: '邮政编码',
}
export function billingOf(card: Card): Billing {
  return {
    fullName: '',
    country: '',
    line1: card.address,
    line2: '',
    city: '',
    region: '',
    postalCode: '',
    ...card.billing,
  }
}
export function fullAddress(b: Billing) {
  const city = [b.city, b.region].filter(Boolean).join(', ')
  return [b.fullName, b.line1, b.line2, [city, b.postalCode].filter(Boolean).join(' '), b.country]
    .filter(Boolean)
    .join('\n')
}
