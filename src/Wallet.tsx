import { billingOf, billingLabels, billingKeys, fullAddress } from './model'
import { MapPin, ChevronDown } from 'lucide-react'
import { Hint } from './Controls'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Menu } from '@base-ui/react/menu'
import { toast } from 'sonner'
import {
  ArrowUpToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  Pencil,
  RotateCw,
  ShieldCheck,
  Star,
  Trash2,
  Palette,
} from 'lucide-react'
import { type Card, grouped, masked } from './model'
import { Brand, Face } from './Card'

export function Deck({
  cards,
  active,
  select,
  step,
  flip,
  toggle,
}: {
  cards: Card[]
  active: Card
  select: (id: string) => void
  step: (dir: number) => void
  flip: boolean
  toggle: () => void
}) {
  const n = cards.length,
    idx = cards.indexOf(active)
  const deck = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (
      document.body.classList.contains('keyboard') ||
      !!deck.current?.querySelector('.face-wrap')?.getAnimations().length ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const entries = Array.from(deck.current!.querySelectorAll<HTMLElement>('.face-wrap'))
    const animations = entries.map((el, i) =>
      el.animate(
        [
          { opacity: 0, transform: 'translateY(6%)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        {
          duration: 250,
          delay: [0, 30, 70, 120, 180][i],
          easing: 'cubic-bezier(.23,1,.32,1)',
          fill: 'backwards',
        },
      ),
    )
    return () => animations.forEach((a) => a.cancel())
  }, [])
  const visible = cards.filter((c) => c !== active)
  const stack =
    visible.length > 4 ? [...visible.slice(idx), ...visible.slice(0, idx)].slice(-4) : visible
  const ordered = [...stack, active]
  const pos = n - idx - 1,
    first = Math.max(0, Math.min(pos - 3, n - 7))
  return (
    <section className="deck-column" aria-label="银行卡">
      <div
        ref={deck}
        className="deck"
        style={{ aspectRatio: '100 / ' + (63.04 + (ordered.length - 1) * 13.55) }}
      >
        {ordered.map((c, i) => {
          const level = ordered.length - 1 - i
          return (
            <div
              key={c.id}
              className={'slot ' + (level === 0 ? 'front' : 'behind')}
              style={{
                zIndex: i + 1,
                transform: 'translateY(' + i * 21.5 + '%) scale(' + (1 - level * 0.026) + ')',
              }}
            >
              <Face
                card={c}
                selected={!level}
                onClick={level ? () => select(c.id) : toggle}
                flipped={!level && flip}
                onSwipe={!level ? step : undefined}
              />
            </div>
          )
        })}
      </div>
      {n > 1 && (
        <div className="pager">
          <button className="icon" aria-label="上一张" onClick={() => step(-1)}>
            <ChevronLeft />
          </button>
          <div className="dots">
            {cards
              .slice()
              .reverse()
              .slice(first, first + 7)
              .map((c) => (
                <button
                  key={c.id}
                  title={c.bank + ' · ' + c.number.slice(-4)}
                  aria-label={'选择 ' + c.bank + ' ' + c.number.slice(-4)}
                  aria-current={active === c}
                  onClick={() => select(c.id)}
                />
              ))}
          </div>
          <button className="icon" aria-label="下一张" onClick={() => step(1)}>
            <ChevronRight />
          </button>
          {n > 7 && (
            <span>
              {pos + 1} / {n}
            </span>
          )}
        </div>
      )}
    </section>
  )
}
function Row({
  label,
  value,
  hidden,
  plain,
  number = false,
  muted = false,
}: {
  label: string
  value: string
  hidden?: string
  plain?: boolean
  number?: boolean
  muted?: boolean
}) {
  const [visible, show] = useState(false),
    [copied, mark] = useState(false)
  useEffect(() => {
    if (!visible) return
    const hide = () => show(false),
      id = setTimeout(hide, 15000)
    window.addEventListener('blur', hide)
    return () => {
      clearTimeout(id)
      window.removeEventListener('blur', hide)
    }
  }, [visible])
  useEffect(() => {
    if (copied) {
      const id = setTimeout(() => mark(false), 1500)
      return () => clearTimeout(id)
    }
  }, [copied])
  async function copy() {
    try {
      if (window.wallet) await window.wallet.copy(value)
      else await navigator.clipboard.writeText(value)
      mark(true)
      toast.success(label + '已复制' + (window.wallet ? '，30 秒后自动清除' : ''), { id: 'copy' })
    } catch {
      toast.error('复制失败，请检查剪贴板权限')
    }
  }
  return (
    <div className={'row' + (plain ? ' plain' : '')}>
      <div className="row-text">
        <span>{label}</span>
        <strong className={(number ? 'pan ' : '') + (muted ? 'muted' : '')}>
          {!value ? '未填写' : hidden && !visible ? hidden : number ? grouped(value) : value}
        </strong>
      </div>
      <div className="row-tools">
        {hidden && value && (
          <Icon
            cls={visible ? 'revealed' : ''}
            label={(visible ? '隐藏' : '显示') + label}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Icon>
        )}
        {!plain && value && (
          <Icon cls={copied ? 'copied' : ''} label={'复制' + label} onClick={copy}>
            {copied ? <Check className="success" /> : <Copy />}
          </Icon>
        )}
      </div>
    </div>
  )
}
export function Icon({
  label,
  onClick,
  children,
  cls = '',
}: {
  label: string
  onClick: () => void
  children: ReactNode
  cls?: string
}) {
  return (
    <Hint label={label}>
      <button type="button" className={'icon ' + cls} aria-label={label} onClick={onClick}>
        {children}
      </button>
    </Hint>
  )
}
export function Details({
  card: c,
  edit,
  art,
  remove,
  fav,
  toggle,
  demo,
  top,
  settings,
  isTop,
}: {
  card: Card
  edit: () => void
  art: () => void
  remove: () => void
  fav: () => void
  toggle: () => void
  demo: boolean
  top: () => void
  settings: () => void
  isTop: boolean
}) {
  const h = useRef<HTMLElement>(null)
  useEffect(() => {
    if (
      !document.body.classList.contains('keyboard') &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      h.current?.animate(
        [
          { opacity: 0.5, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 200, easing: 'cubic-bezier(.23,1,.32,1)' },
      )
  }, [c.id])
  return (
    <div className="details-column">
      <article className="details">
        <header className="bank-line">
          <Brand name={c.bank} override={c.logo} icon />
          <div className="bank-title">
            <h2>{c.bank}</h2>
            <span>
              {c.network} <i>·</i> {c.type}
            </span>
          </div>
          <Icon
            label={c.favorite ? '取消收藏' : '收藏卡片'}
            onClick={fav}
            cls={'star ' + (c.favorite ? 'active' : '')}
          >
            <Star />
          </Icon>
          <Menu.Root>
            <Menu.Trigger className="icon" aria-label="更多操作" title="更多操作">
              <Ellipsis />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={6} className="menu-position">
                <Menu.Popup className="menu">
                  <Menu.Item onClick={toggle}>
                    <RotateCw />
                    翻转卡片
                  </Menu.Item>
                  {!isTop && (
                    <Menu.Item onClick={top}>
                      <ArrowUpToLine />
                      设为首张卡
                    </Menu.Item>
                  )}
                  <Menu.Separator />
                  <Menu.Item onClick={remove} className="danger">
                    <Trash2 />
                    删除卡片
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </header>
        <section className="rows" key={c.id} ref={h}>
          <Row label="卡号" number value={c.number} hidden={masked(c.number)} />
          <Row label="持卡人" value={c.holder} />
          <Row label="有效期" value={c.expiry} />
          <Row label="安全码" value={c.cvv} hidden={'•'.repeat(c.cvv.length)} />
          <BillingSummary card={c} />
          {c.note && <Row label="备注" value={c.note} plain />}
        </section>
        <div className="main-actions">
          <button className="btn primary" onClick={art}>
            <Palette />
            更换卡面
          </button>
          <button className="btn secondary" onClick={edit}>
            <Pencil />
            编辑卡片
          </button>
        </div>
      </article>
      <button className="status" onClick={settings}>
        {demo ? (
          <>
            <Info />
            示例卡包 · 数据仅供体验
          </>
        ) : (
          <>
            <ShieldCheck />
            已在本机加密保存
            <LockKeyhole />
          </>
        )}
      </button>
    </div>
  )
}

function BillingSummary({ card }: { card: Card }) {
  const b = billingOf(card)
  const text = fullAddress(b)
  if (!text) return null
  return (
    <details className="bill-details">
      <summary>
        <MapPin />
        账单地址
        <ChevronDown />
      </summary>
      <div className="bill-body">
        {billingKeys
          .filter((k) => b[k])
          .map((k) => (
            <Row key={k} label={billingLabels[k]} value={b[k]} />
          ))}
        <button
          type="button"
          className="btn secondary full"
          onClick={async () => {
            try {
              if (window.wallet) await window.wallet.copy(text)
              else await navigator.clipboard.writeText(text)
              toast.success('完整账单地址已复制' + (window.wallet ? '，30 秒后自动清除' : ''), {
                id: 'copy',
              })
            } catch {
              toast.error('复制失败，请检查剪贴板权限')
            }
          }}
        >
          <Copy />
          复制完整地址
        </button>
      </div>
    </details>
  )
}
