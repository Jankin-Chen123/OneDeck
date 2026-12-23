import { createContext, useContext, useRef, useState } from 'react'
import { Check, ChevronRight, ImagePlus, Search, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Modal, UploadArt } from './Dialogs'
import { artStyle, artworks, type Card } from './model'

export type Asset = { kind: 'art' | 'logo'; name: string; src: string }
export const Assets = createContext<Asset[]>([])
export const brands = [
  ['bybit', 'Bybit', 'm0'],
  ['bitget', 'Bitget', 'm1'],
  ['wallet', 'Bitget Wallet', 'aurora'],
  ['gate-io', 'Gate', 'm2'],
  ['infini', 'Infini', 'm3'],
  ['redotpay', 'RedotPay', 'm6'],
  ['ether', 'ether.fi', 'glass'],
  ['ready', 'Ready', 'dune'],
  ['tria', 'Tria', 'm5'],
  ['kast', 'KAST', 'm4'],
  ['okx', 'OKX', 'silk'],
  ['binance', 'Binance', 'm7'],
  ['crypto-com', 'Crypto.com', 'ink'],
  ['coinbase', 'Coinbase', 's4'],
  ['metamask', 'MetaMask', 'dune'],
  ['safepal', 'SafePal', 'glass'],
  ['onekey', 'OneKey', 'forest'],
  ['dupay', 'Dupay', 's2'],
  ['upay', 'UPay', 'm8'],
  ['nexo', 'Nexo', 'm5'],
  ['wirex', 'Wirex', 'm1'],
  ['bitpay', 'BitPay', 'm2'],
  ['kucoin', 'KuCoin', 'pine'],
  ['kraken', 'Kraken', 's5'],
  ['backpack', 'Backpack', 'm6'],
  ['ledger', 'Ledger', 'm4'],
  ['gnosis', 'Gnosis Pay', 's7'],
  ['trust', 'Trust Wallet', 's1'],
  ['imtoken', 'imToken', 's3'],
  ['token-pocket', 'TokenPocket', 'ink'],
  ['solflare', 'Solflare', 's8'],
  ['phantom', 'Phantom', 'cosmos'],
  ['exodus', 'Exodus', 'm8'],
  ['rabby', 'Rabby', 'glass'],
  ['rainbow', 'Rainbow', 's5'],
  ['zerion', 'Zerion', 's2'],
  ['gemini', 'Gemini', 'aurora'],
  ['swissborg', 'SwissBorg', 'pine'],
  ['bitstamp', 'Bitstamp', 'forest'],
  ['pionex', 'Pionex', 'm0'],
  ['bitrefill', 'Bitrefill', 'forest'],
  ['reap', 'Reap', 'm1'],
  ['cryptopay', 'Cryptopay', 'm4'],
  ['holyheld', 'Holyheld', 'm8'],
  ['ypt', 'YPT', 'm3'],
  ['PLU', 'Plutus', 'm2'],
  ['USDT', 'USDT', 'pine'],
  ['USDC', 'USDC', 'ink'],
  ['BTC', 'Bitcoin', 'm0'],
  ['ETH', 'Ethereum', 'silk'],
  ['SOL', 'Solana', 'm8'],
  ['BNB', 'BNB', 'm7'],
]
const more = [
  'redotpay',
  'ether',
  'ready',
  'tria',
  'pionex',
  'bitrefill',
  'reap',
  'cryptopay',
  'holyheld',
  'ypt',
]
const full = [
  'okx',
  'bybit',
  'bitget',
  'wallet',
  'infini',
  'nexo',
  'kast',
  'upay',
  'safepal',
  'wirex',
  'bitpay',
]
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '')
export function matchBrand(name: string) {
  const key = normalize(name)
  if (!key) return
  const alias: Record<string, string> = {
    芝麻开门: 'gate-io',
    币安: 'binance',
    欧易: 'okx',
    小狐狸: 'metamask',
    库币: 'kucoin',
    比特币: 'BTC',
    以太坊: 'ETH',
  }
  return [...brands]
    .sort((a, b) => b[1].length - a[1].length)
    .find(
      ([id, title]) =>
        key.startsWith(normalize(title)) ||
        key === normalize(id) ||
        (!['wallet', 'ether', 'safe'].includes(id) && key.startsWith(normalize(id))) ||
        alias[key] === id,
    )
}
export function BrandMark({ brand, icon = false }: { brand: string; icon?: boolean }) {
  const entry = brands.find((b) => b[0] === brand)
  const custom = brand.startsWith('data:image/webp;base64,')
  if (!entry && !custom) return null
  const url = custom
    ? brand
    : icon && ['bitget', 'infini', 'wallet'].includes(brand)
      ? './brands/' + brand + '-icon.svg'
      : './brands/' +
        brand +
        (brand === 'ypt' ? '.jpg' : [...more, 'dupay', 'upay'].includes(brand) ? '.png' : '.svg')
  const word = full.includes(brand) || custom
  return (
    <span
      className={
        'mark mark-' +
        (custom ? 'upload' : brand) +
        (word ? ' wordmark' : '') +
        (icon ? ' symbol' : '') +
        (more.includes(brand) ? ' app-icon' : '')
      }
    >
      <img alt="" draggable={false} src={url} />
      {!word && !icon && <span>{entry?.[1]}</span>}
    </span>
  )
}
export function collect(cards: Card[], assets: Asset[]) {
  const list = [...assets]
  for (const c of cards)
    for (const kind of ['art', 'logo'] as const) {
      const src = c[kind]
      if (
        src?.startsWith('data:image/webp;base64,') &&
        !list.some((a) => a.kind === kind && a.src === src)
      )
        list.unshift({ kind, src, name: c.bank + (kind === 'art' ? ' 卡面' : '') })
    }
  return list
}
export function UploadLogo({ onChange }: { onChange: (src: string, name: string) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        type="file"
        hidden
        ref={input}
        accept="image/png,image/jpeg,image/webp,image/avif,image/svg+xml"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          let url = ''
          try {
            if (
              file.size > 8 * 1024 * 1024 ||
              !['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/svg+xml'].includes(
                file.type,
              )
            )
              throw Error()
            const img = new Image()
            img.src = url = URL.createObjectURL(file)
            await img.decode()
            if (!img.naturalWidth || !img.naturalHeight) throw Error()
            const canvas = document.createElement('canvas')
            const s = Math.min(
              900 / img.naturalWidth,
              420 / img.naturalHeight,
              file.type === 'image/svg+xml' ? 10 : 1,
            )
            canvas.width = Math.max(1, Math.round(img.naturalWidth * s))
            canvas.height = Math.max(1, Math.round(img.naturalHeight * s))
            canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
            onChange(
              canvas.toDataURL('image/webp', 0.98),
              file.name.replace(/\.[^.]+$/, '').slice(0, 40),
            )
          } catch {
            toast.error('请选择 8 MB 内的 PNG、SVG、WebP、JPG 或 AVIF 标志')
          } finally {
            if (url) URL.revokeObjectURL(url)
          }
        }}
      />
      <button className="btn secondary upload" type="button" onClick={() => input.current?.click()}>
        <Upload />
        上传 Logo
      </button>
    </>
  )
}
export function LogoChooser({
  card,
  onChange,
}: {
  card: Card
  onChange: (logo: string, brand?: string, skin?: string) => void
}) {
  const [open, setOpen] = useState(false),
    [q, search] = useState('')
  const assets = useContext(Assets).filter((a) => a.kind === 'logo')
  const picked = card.logo || 'auto'
  const label =
    picked === 'auto'
      ? '自动匹配'
      : picked === 'none'
        ? '隐藏标志'
        : picked === 'text'
          ? '仅显示名称'
          : (brands.find((b) => b[0] === picked)?.[1] ?? '自定义 Logo')
  function choose(id: string, name?: string, skin?: string) {
    onChange(id, name, skin)
    setOpen(false)
    search('')
  }
  return (
    <>
      <button type="button" className="logo-choice" onClick={() => setOpen(true)}>
        品牌标志
        <span>
          {label}
          <ChevronRight />
        </span>
      </button>
      {open && (
        <Modal title="选择品牌标志" close={() => setOpen(false)}>
          <div className="logo-search">
            <div className="search">
              <Search />
              <input
                aria-label="搜索品牌"
                value={q}
                placeholder="搜索品牌"
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <UploadLogo onChange={(src, name) => choose(src, name)} />
          </div>
          <div className="mode-options">
            {[
              ['auto', '自动匹配'],
              ['text', '仅显示名称'],
              ['none', '隐藏标志'],
            ].map(([id, name]) => (
              <button type="button" aria-pressed={id === picked} key={id} onClick={() => choose(id)}>
                {name}
              </button>
            ))}
          </div>
          <div className="brand-options">
            {[...assets.map((a) => [a.src, a.name, '']), ...brands]
              .filter(
                ([id, name]) =>
                  name.toLowerCase().includes(q.trim().toLowerCase()) ||
                  (!id.startsWith('data:') && id.includes(q.trim().toLowerCase())),
              )
              .map(([id, name, skin]) => (
                <button
                  type="button"
                  className="brand-button"
                  key={id}
                  title={name}
                  aria-label={name}
                  aria-pressed={picked === id}
                  onClick={() => choose(id, name, skin)}
                >
                  <BrandMark brand={id} />
                  {picked === id && <Check />}
                </button>
              ))}
          </div>
          <p className="logo-help">可上传透明 PNG、SVG 或 WebP。保存卡片后，可在素材库中复用。</p>
        </Modal>
      )}
    </>
  )
}
export function Library({
  pickArt,
  pickBrand,
  add,
  remove,
}: {
  pickArt: (id: string) => void
  pickBrand: (logo: string, name: string, skin?: string) => void
  add: (a: Asset) => void
  remove: (a: Asset) => void
}) {
  const [mode, setMode] = useState('art'),
    [q, setQ] = useState('')
  const assets = useContext(Assets)
  const [pending, setPending] = useState<Asset>()
  const list =
    mode === 'mine'
      ? assets
      : mode === 'art'
        ? artworks.map(([src, name]) => ({ name, src, kind: 'art' }) as Asset)
        : brands.map(([src, name]) => ({ name, src, kind: 'logo' }) as Asset)
  const matches = list.filter((a) => a.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <div className="lib-upload">
        <UploadLogo onChange={(src, name) => setPending({ src, name, kind: 'logo' })} />
        <UploadArt update={(src) => setPending({ src, kind: 'art', name: '我的卡面' })} />
      </div>
      <div className="lib-tools">
        <div className="filters">
          {[
            ['art', '卡面', artworks.length],
            ['brand', '品牌 Logo', brands.length],
            ['mine', '我的上传', assets.length],
          ].map(([id, title, count]) => (
            <button
              key={id}
              aria-pressed={mode === id}
              onClick={() => {
                setMode(String(id))
                setQ('')
              }}
            >
              {title} <span>{count}</span>
            </button>
          ))}
        </div>
        <div className="search">
          <Search />
          <input
            aria-label="搜索素材"
            placeholder="搜索素材"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      {mode === 'brand' && (
        <p className="library-hint">每个标志都配有推荐卡面，点选后可单独更换背景。</p>
      )}
      <div key={mode} className={'library ' + (mode === 'brand' ? 'logos' : '')}>
        {matches.map((a, i) => {
          const preset = brands.find((b) => b[0] === a.src)
          return (
            <div className="asset-tile" key={i}>
              <button
                className="art-tile"
                onClick={() =>
                  a.kind === 'art' ? pickArt(a.src) : pickBrand(a.src, a.name, preset?.[2])
                }
              >
                <div style={artStyle(a.kind === 'art' ? a.src : preset?.[2] || 'silk')}>
                  {a.kind === 'logo' && <BrandMark brand={a.src} />}
                </div>
                <strong>{a.name}</strong>
              </button>
              {mode === 'mine' && (
                <button
                  className="icon remove"
                  title="删除素材"
                  aria-label={'删除素材 ' + a.name}
                  onClick={() => remove(a)}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          )
        })}
      </div>
      {!matches.length && (
        <div className="empty">
          <ImagePlus />
          <h2>{q ? '没有匹配的素材' : '上传卡面或 Logo 后，即可在这里复用'}</h2>
        </div>
      )}
      {pending && (
        <Modal title="保存素材" close={() => setPending(undefined)}>
          <div className="asset-preview" style={artStyle(pending.kind === 'art' ? pending.src : 'silk')}>
            {pending.kind === 'logo' && <BrandMark brand={pending.src} />}
          </div>
          <label>
            素材名称
            <input
              maxLength={40}
              value={pending.name}
              onChange={(e) => setPending({ ...pending, name: e.target.value })}
            />
          </label>
          <button
            className="primary btn full"
            disabled={!pending.name.trim()}
            onClick={() => {
              setMode('mine')
              setQ('')
              add(pending)
              setPending(undefined)
            }}
          >
            保存到素材库
          </button>
        </Modal>
      )}
    </>
  )
}
