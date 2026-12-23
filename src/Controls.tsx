import { useState, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Select } from '@base-ui/react/select'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { Tooltip } from '@base-ui/react/tooltip'
import {
  Check,
  ChevronDown,
  Clock3,
  CreditCard,
  Landmark,
  WalletCards,
  Smartphone,
  Gift,
} from 'lucide-react'
import { BrandMark, brands, type Asset } from './Library'
import { artStyle, type Card } from './model'
import { siVisa, siJcb, siAmericanexpress } from 'simple-icons'

type Option = { value: string; label: string; icon?: ReactNode }
export function Choice({
  value,
  onChange,
  options,
  label,
}: {
  value: string
  onChange: (value: string) => void
  options: Option[]
  label: string
}) {
  const item = options.find((o) => o.value === value)
  return (
    <Select.Root
      items={options}
      value={value}
      onValueChange={(v) => {
        if (v !== null) onChange(v)
      }}
      modal={false}
    >
      <Select.Trigger className="choice" aria-label={label}>
        {item?.icon}
        <Select.Value className="choice-label" />
        <Select.Icon className="down">
          <ChevronDown />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner
          className="float-position"
          alignItemWithTrigger={false}
          sideOffset={6}
          collisionPadding={10}
        >
          <Select.Popup className="float-surface">
            <Select.List className="choice-list">
              {options.map((opt) => (
                <Select.Item className="choice-item" key={opt.value} value={opt.value}>
                  {opt.icon}
                  <Select.ItemText className="choice-label">{opt.label}</Select.ItemText>
                  <Select.ItemIndicator className="item-check">
                    <Check />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
export const timeChoices = [1, 3, 5, 10, 15, 30].map((m) => ({
  value: String(m),
  label: m + ' 分钟',
  icon: <Clock3 className="option-glyph" />,
}))
export const cardChoices = (cards: Card[]) =>
  cards.map((c) => ({
    value: c.id,
    label: c.bank + ' · ' + c.number.slice(-4),
    icon: <span className="choice-face" style={artStyle(c.art)} />,
  }))
export const typeChoices = (values: string[]) =>
  values.map((value, i) => {
    const Icon = [CreditCard, Landmark, Gift, Smartphone][i] ?? WalletCards
    return { value, label: value, icon: <Icon className="option-glyph" /> }
  })
export const networkChoices = (values: string[]) =>
  values.map((value) => {
    const glyph =
      value === 'Visa'
        ? siVisa
        : value === 'JCB'
          ? siJcb
          : value === 'American Express'
            ? siAmericanexpress
            : null
    return {
      value,
      label: value,
      icon: (
        <span className="scheme" data-scheme={value}>
          {glyph ? (
            <svg viewBox="0 0 24 24">
              <path d={glyph.path} />
            </svg>
          ) : value === 'Mastercard' ? (
            <span className="twins" />
          ) : value === '银联' ? (
            <i>银联</i>
          ) : value === 'Discover' ? (
            <i>DISC</i>
          ) : (
            <CreditCard />
          )}
        </span>
      ),
    }
  })
export function IssuerField({
  custom,
  value,
  onChange,
}: {
  custom: Asset[]
  value: string
  onChange: (v: string) => void
}) {
  const entries = useMemo(
    () =>
      new Map([
        ...brands.map(([id, title]) => [title, id] as const),
        ...custom.map((a) => [a.name, a.src] as const),
      ]),
    [custom],
  )
  const names = Array.from(entries.keys())
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const filtered = names.filter((n) => n.toLowerCase().includes(query.toLowerCase().trim()))
  return (
    <Autocomplete.Root
      items={names}
      filteredItems={filtered}
      open={open && filtered.length > 0}
      onOpenChange={(next, details) => {
        if (details.reason !== 'input-change') setQuery('')
        setOpen(next)
      }}
      value={value}
      onValueChange={(v, details) => {
        if (details.reason === 'input-change') {
          setQuery(v)
          setOpen(true)
        }
        onChange(v.slice(0, 40))
      }}
      openOnInputClick
    >
      <Autocomplete.InputGroup className="issuer-field">
        <Autocomplete.Input
          autoFocus
          required
          maxLength={40}
          aria-label="发卡机构"
          placeholder="银行或品牌名称"
        />
        <Autocomplete.Trigger aria-label="展开品牌列表" className="issuer-trigger">
          <ChevronDown />
        </Autocomplete.Trigger>
      </Autocomplete.InputGroup>
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          className="float-position issuer-position"
          sideOffset={6}
          collisionPadding={10}
        >
          <Autocomplete.Popup className="float-surface">
            <Autocomplete.List className="choice-list issuer-list">
              {(name: string) => (
                <Autocomplete.Item key={name} className="choice-item" value={name}>
                  <span className="issuer-logo">
                    <BrandMark brand={entries.get(name)!} icon />
                  </span>
                  <span className="choice-label">{name}</span>
                  {value === name && <Check className="checked" />}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
export function Hint({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={8} className="hint-position">
          <Tooltip.Popup className="hint-bubble">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
export const motionOK = () =>
  !document.body.classList.contains('keyboard') &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches
export function useSectionMotion(tab: string, grid: boolean, screen: string) {
  const last = useRef(tab)
  const previous = useRef(new Map<string, DOMRect>())
  const nav = useRef<HTMLElement>(null)
  const content = useRef<HTMLElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const box = nav.current,
      bar = mark.current
    if (!box || !bar) return
    function align() {
      const chosen = box!.querySelector<HTMLElement>('.on')
      if (!chosen) return
      const anchor = chosen.getBoundingClientRect(),
        parent = box!.getBoundingClientRect()
      bar!.style.transform =
        'translateX(' + (anchor.left - parent.left) + 'px) scaleX(' + anchor.width + ')'
    }
    align()
    const obs = new ResizeObserver(align)
    obs.observe(box)
    return () => obs.disconnect()
  }, [tab, screen])
  useLayoutEffect(() => {
    const main = content.current
    const order = ['wallet', 'stars', 'art']
    const direction = Math.sign(order.indexOf(tab) - order.indexOf(last.current))
    last.current = tab
    if (!main) return
    if (direction) window.scrollTo({ top: 0, behavior: 'instant' })
    const animations: Animation[] = []
    if (motionOK() && direction) {
      animations.push(
        main.animate(
          [
            { opacity: 0.35, transform: 'translateX(' + direction * 15 + 'px)' },
            { opacity: 1, transform: 'translateX(0)' },
          ],
          { duration: 250, easing: 'cubic-bezier(.23,1,.32,1)' },
        ),
      )
    }
    const origins = previous.current
    previous.current = new Map()
    if (motionOK() && origins.size && !direction) {
      for (const el of main.querySelectorAll<HTMLElement>('[data-card-id]')) {
        const src = origins.get(el.dataset.cardId!)
        const dest = el.getBoundingClientRect()
        if (!src || !dest.width || dest.top > innerHeight) continue
        const x = src.left - dest.left + (src.width - dest.width) / 2,
          y = src.top - dest.top + (src.height - dest.height) / 2
        animations.push(
          el.animate(
            [
              { translate: x + 'px ' + y + 'px', scale: String(src.width / dest.width) },
              { translate: '0 0', scale: '1' },
            ],
            { duration: 290, easing: 'cubic-bezier(.32,.72,0,1)' },
          ),
        )
      }
      const details = main.querySelector('.details-column')
      if (details)
        animations.push(
          details.animate(
            [
              { opacity: 0, transform: 'translateX(12px)' },
              { opacity: 1, transform: 'translateX(0)' },
            ],
            { duration: 250, easing: 'cubic-bezier(.23,1,.32,1)' },
          ),
        )
    }
    return () => animations.forEach((a) => a.cancel())
  }, [tab, grid, screen])
  function capture() {
    if (!motionOK()) return
    for (const el of content.current?.querySelectorAll<HTMLElement>('[data-card-id]') ?? []) {
      const r = el.getBoundingClientRect()
      if (r.bottom > 0 && r.top < innerHeight) previous.current.set(el.dataset.cardId!, r)
    }
    if (grid) window.scrollTo({ top: 0, behavior: 'instant' })
  }
  return { nav, content, mark, capture }
}
