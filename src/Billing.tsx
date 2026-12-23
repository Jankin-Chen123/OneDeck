import { useState } from 'react'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { allCountries } from 'country-region-data'
import { Check, ChevronDown, Globe2, MapPin } from 'lucide-react'
import { type Billing, type Card, billingOf } from './model'
import './billing.css'

const zh = new Intl.DisplayNames(['zh-Hans'], { type: 'region' })
const en = new Intl.DisplayNames(['en'], { type: 'region' })
const countries = allCountries
  .map(([original, code, regions]) => ({
    name: en.of(code) ?? original,
    code,
    local: zh.of(code) ?? original,
    regions,
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en'))
const simplify = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\s.\-]/g, '')
    .toLowerCase()
type Place = { name: string; code: string; local?: string }
function PlaceField({
  label,
  value,
  items,
  placeholder,
  update,
  world = false,
}: {
  label: string
  value: string
  items: Place[]
  placeholder: string
  update: (v: string) => void
  world?: boolean
}) {
  const [open, toggle] = useState(false)
  const [query, search] = useState('')
  const q = simplify(query)
  const matches = items.filter((p) =>
    [p.name, p.code, p.local ?? ''].some((v) => simplify(v).includes(q)),
  )
  if (q) matches.sort((a, b) => Number(simplify(b.code) === q) - Number(simplify(a.code) === q))
  return (
    <Autocomplete.Root
      items={items}
      filteredItems={matches}
      itemToStringValue={(p) => p.name}
      value={value}
      open={open && matches.length > 0}
      onOpenChange={(v, detail) => {
        if (detail.reason !== 'input-change') search('')
        toggle(v)
      }}
      onValueChange={(v, detail) => {
        if (detail.reason === 'input-change') {
          search(v)
          toggle(true)
        }
        update(v)
      }}
      openOnInputClick
    >
      <Autocomplete.InputGroup className="issuer-field place-field">
        {world && <Globe2 />}
        <Autocomplete.Input
          maxLength={100}
          placeholder={placeholder}
          aria-label={label}
          autoComplete="off"
        />
        {items.length > 0 && (
          <Autocomplete.Trigger className="issuer-trigger" aria-label={'选择' + label}>
            <ChevronDown />
          </Autocomplete.Trigger>
        )}
      </Autocomplete.InputGroup>
      <Autocomplete.Portal>
        <Autocomplete.Positioner
          className="float-position issuer-position"
          sideOffset={6}
          collisionPadding={10}
        >
          <Autocomplete.Popup className="float-surface">
            <Autocomplete.List className="choice-list place-list">
              {(p: Place) => (
                <Autocomplete.Item key={p.name + p.code} value={p} className="choice-item">
                  {world ? (
                    <span className="country-code">{p.code}</span>
                  ) : (
                    <MapPin className="option-glyph" />
                  )}
                  <span className="choice-label">{p.name}</span>
                  {p.local && <small>{p.local}</small>}
                  {value === p.name && <Check className="checked" />}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  )
}
export function BillingFields({ card, update }: { card: Card; update: (value: Billing) => void }) {
  const data = billingOf(card)
  const country = countries.find((p) =>
    [p.name, p.local, p.code].some((v) => simplify(v) === simplify(data.country)),
  )
  const provinces = (country?.regions ?? []).map(([name, code]) => ({ name, code: code ?? '' }))
  const change = (k: keyof Billing, v: string) => update({ ...data, [k]: v })
  return (
    <div className="billing-fields field-panel">
      <label>
        <span className="billing-name">
          账单全名
          {card.holder && (
            <button type="button" aria-label="同持卡人" onClick={() => change('fullName', card.holder)}>
              同持卡人
            </button>
          )}
        </span>
        <input
          value={data.fullName}
          aria-label="账单全名"
          placeholder="Full name"
          maxLength={100}
          onChange={(e) => change('fullName', e.target.value)}
        />
      </label>
      <label>
        国家或地区
        <PlaceField
          world
          label="国家或地区"
          placeholder="搜索国家或地区 · Country or region"
          items={countries}
          value={data.country}
          update={(v) => change('country', v)}
        />
      </label>
      <label>
        地址行 1
        <input
          aria-label="地址行 1"
          value={data.line1}
          maxLength={240}
          placeholder="门牌号、街道 · Address line 1"
          onChange={(e) => change('line1', e.target.value)}
        />
      </label>
      <label>
        地址行 2
        <input
          aria-label="地址行 2"
          value={data.line2}
          maxLength={200}
          placeholder="公寓、楼层、房间号等（选填）"
          onChange={(e) => change('line2', e.target.value)}
        />
      </label>
      <label>
        城市
        <input
          value={data.city}
          maxLength={100}
          placeholder="City"
          onChange={(e) => change('city', e.target.value)}
        />
      </label>
      <div className="pair">
        <label>
          省 / 州
          <PlaceField
            key={country?.code ?? 'other'}
            label="省 / 州"
            items={provinces}
            value={data.region}
            placeholder="Province / State"
            update={(v) => change('region', v)}
          />
        </label>
        <label>
          邮政编码
          <input
            value={data.postalCode}
            maxLength={32}
            placeholder="Postal code"
            onChange={(e) => change('postalCode', e.target.value)}
          />
        </label>
      </div>
      <small className="explain">所有字段均可选填。保存后可在卡片详情中逐项复制。</small>
    </div>
  )
}
