import { siApple, siWise, siHsbc, siRevolut, siVisa, siAmericanexpress, siJcb } from 'simple-icons'
import { useRef, useState, useLayoutEffect } from 'react'
import { CreditCard, Rotate3d, Wifi } from 'lucide-react'
import { artStyle, masked, type Card } from './model'
import { BrandMark, matchBrand } from './Library'
const banks: Record<string, string> = {
  招商银行: 'CMBCHINA',
  中国银行: 'BOC',
  中国工商银行: 'ICBC',
  工商银行: 'ICBC',
  中国建设银行: 'CCB',
  建设银行: 'CCB',
  中国农业银行: 'ABC',
  农业银行: 'ABC',
  浦发银行: 'SPDB',
  平安银行: 'PAB',
  中信银行: 'CITIC',
  中国邮政储蓄银行: 'POST',
  交通银行: 'BOCO',
  民生银行: 'CMBC',
  兴业银行: 'CIB',
  光大银行: 'CEB',
  广发银行: 'GDB',
  北京银行: 'BCCB',
  华夏银行: 'HXB',
}
function Glyph({ glyph, view = '0 0 24 24' }: { glyph: { path: string }; view?: string }) {
  return (
    <svg className="glyph" viewBox={view} aria-hidden="true" fill="currentColor">
      <path d={glyph.path} />
    </svg>
  )
}
export function Brand({
  name,
  icon = false,
  override,
}: {
  name: string
  icon?: boolean
  override?: string
}) {
  if (override === 'none' && !icon) return <span />
  if (override === 'text' && !icon)
    return (
      <span className="brand">
        <span>{name}</span>
      </span>
    )
  const id = override && !['none', 'text', 'auto'].includes(override) ? override : matchBrand(name)?.[0]
  if (id)
    return icon ? (
      <div className={'brand-icon branded'}>
        <BrandMark brand={id} icon />
      </div>
    ) : (
      <BrandMark brand={id} />
    )
  const key = name.toLowerCase().trim()
  const cn = Object.hasOwn(banks, name) ? banks[name] : undefined
  const cls =
    cn ||
    (['apple', 'wise', 'hsbc', 'revolut'].includes(key.split(' ')[0])
      ? key.split(' ')[0]
      : 'custom-bank')
  const logo = cn ? (
    <i className={'bank-logo logo-' + cn} />
  ) : key.includes('apple') ? (
    <Glyph glyph={siApple} />
  ) : key === 'wise' ? (
    <Glyph glyph={siWise} />
  ) : key === 'hsbc' ? (
    <Glyph glyph={siHsbc} view="0 5.8 24 12.4" />
  ) : key === 'revolut' ? (
    <Glyph glyph={siRevolut} />
  ) : null
  if (icon) return <div className={'brand-icon ' + cls}>{logo || <CreditCard />}</div>
  return (
    <span className={'brand ' + cls}>
      {key !== 'revolut' && logo}
      <span>
        {key === 'apple card' ? 'Card' : key === 'wise' ? 'WISE' : name || '发卡机构'}
        {cn === 'CMBCHINA' && <small>CHINA MERCHANTS BANK</small>}
      </span>
    </span>
  )
}
function Network({ name }: { name: string }) {
  if (name === 'Mastercard')
    return (
      <svg viewBox="0 0 64 40" className="mc">
        <circle fill="#ff352a" cx="20" cy="20" r="20" />
        <circle fill="#ffae14" cx="44" cy="20" r="20" />
        <path fill="#ff6b00" d="M32 4a20 20 0 0 1 0 32 20 20 0 0 1 0-32" />
      </svg>
    )
  if (name === 'Visa') return <Glyph glyph={siVisa} view="0 8 24 8" />
  if (name === 'American Express') return <Glyph glyph={siAmericanexpress} />
  if (name === 'JCB') return <Glyph glyph={siJcb} />
  if (name === '银联')
    return (
      <b className="union">
        UnionPay
        <br />
        银联
      </b>
    )
  return <strong>{name === '其他' ? '' : name}</strong>
}
function Chip() {
  return (
    <svg viewBox="0 0 58 44" className="chip" aria-hidden="true">
      <rect
        x=".6"
        y=".6"
        width="56.8"
        height="42.8"
        rx="8"
        fill="none"
        stroke="#ffe7ac"
        strokeWidth="1.2"
      />
      <g fill="none" stroke="#816031" strokeWidth="1.1">
        <rect x="18" y="8.5" width="22" height="27" rx="6" />
        <path d="M0 15h18m22 0h18M0 29h18m22 0h18M13 0l9 9m23-9-9 9M13 44l9-9m23 9-9-9" />
      </g>
    </svg>
  )
}
interface Props {
  card: Card
  selected?: boolean
  mini?: boolean
  onClick?: () => void
  flipped?: boolean
  onSwipe?: (dir: number) => void
}
export function Face({ card: c, selected = true, mini = false, onClick, flipped, onSwipe }: Props) {
  const ref = useRef<HTMLButtonElement>(null)
  const [over, setOver] = useState(false)
  const touch = useRef(0),
    moved = useRef(false)
  const previous = useRef(c.art)
  useLayoutEffect(() => {
    const last = previous.current
    previous.current = c.art
    if (
      last === c.art ||
      document.body.classList.contains('keyboard') ||
      matchMedia('(prefers-reduced-motion:reduce)').matches
    )
      return
    const layer = ref.current?.querySelector<HTMLElement>('.old-art')
    if (!layer) return
    layer.style.backgroundImage = artStyle(last).backgroundImage
    const animation = layer.animate(
      [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }],
      { duration: 290, easing: 'cubic-bezier(.32,.72,0,1)' },
    )
    animation.onfinish = () => {
      layer.style.backgroundImage = ''
    }
    return () => {
      animation.cancel()
      layer.style.backgroundImage = ''
    }
  }, [c.art])
  function reset() {
    setOver(false)
    if (ref.current) {
      ref.current.style.transitionDuration = ''
      ref.current.style.transform = ''
    }
  }
  return (
    <button
      type="button"
      data-card-id={onClick ? c.id : undefined}
      ref={ref}
      tabIndex={onClick ? 0 : -1}
      aria-label={c.bank + ' 尾号 ' + c.number.slice(-4) + (onSwipe ? '，点击翻面' : '')}
      className={
        'face-wrap' + (flipped ? ' turned' : '') + (mini ? ' mini' : '') + (onClick ? '' : ' static')
      }
      onClick={() => {
        if (!moved.current) onClick?.()
        moved.current = false
      }}
      onPointerLeave={reset}
      onPointerCancel={reset}
      onPointerDown={(e) => {
        touch.current = e.clientX
        moved.current = false
        if (onSwipe) e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerUp={(e) => {
        const dx = e.clientX - touch.current
        if (onSwipe && Math.abs(dx) > 48) {
          moved.current = true
          onSwipe(dx < 0 ? 1 : -1)
        }
        reset()
      }}
      onPointerMove={(e) => {
        if (
          onSwipe &&
          e.buttons === 1 &&
          e.currentTarget.hasPointerCapture(e.pointerId) &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          const delta = Math.max(-115, Math.min(115, e.clientX - touch.current))
          e.currentTarget.style.transitionDuration = '0s'
          e.currentTarget.style.transform =
            'translateX(' + delta * 0.55 + 'px) rotate(' + delta * 0.038 + 'deg)'
          return
        }
        if (
          !onSwipe ||
          e.pointerType !== 'mouse' ||
          !matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)')
            .matches
        )
          return
        const el = e.currentTarget,
          r = el.getBoundingClientRect(),
          x = (e.clientX - r.left) / r.width - 0.5,
          y = (e.clientY - r.top) / r.height - 0.5
        el.style.transform = 'perspective(1100px) rotateX(' + -6 * y + 'deg) rotateY(' + 7 * x + 'deg)'
        const light = el.querySelector<HTMLElement>('.sheen')!
        light.style.transform = 'translate(' + x * 60 + '%,' + y * 60 + '%)'
        setOver(true)
      }}
    >
      <span className="flip">
        <span className={'face ' + (selected ? 'selected' : 'resting')} style={artStyle(c.art)}>
          <span className="old-art" />
          <span className="card-heading">
            <Brand name={c.bank} override={c.logo} />
            {!selected && <span className="tail">••••&ensp;{c.number.slice(-4)}</span>}
          </span>
          <span className="chip-line">
            <Chip />
            <Wifi className="contactless" strokeWidth={1.9} />
          </span>
          <span className="emboss">{masked(c.number.padEnd(4, '•'))}</span>
          <span className="card-bottom">
            <span>{c.holder || 'CARD HOLDER'}</span>
            <span className="network">
              <Network name={c.network} />
            </span>
          </span>
          <span className="sheen" style={{ opacity: over ? 0.8 : 0 }} />
        </span>
        {onSwipe && (
          <span className="face back" style={artStyle(c.art)}>
            <span className="magnet" />
            <span className="signature">
              {c.holder}
              <b>•••</b>
            </span>
            <span className="back-caption">
              {c.bank} · {c.type}
              <span>{c.expiry || '—'}</span>
            </span>
            <span className="card-bottom">
              <Rotate3d />
              <span className="network">
                <Network name={c.network} />
              </span>
            </span>
          </span>
        )}
      </span>
    </button>
  )
}
