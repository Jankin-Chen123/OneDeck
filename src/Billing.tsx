import { useState } from 'react'
import { Autocomplete } from '@base-ui/react/autocomplete'
import { countries, countryLabels, findCountry, searchPlaces, type Place } from './places'
import { Check, ChevronDown, Globe2, MapPin } from 'lucide-react'
import { type Billing, type Card, billingOf } from './model'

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
  const { matches, global } = searchPlaces(items, query, world)
  return (
    <Autocomplete.Root
      items={global ? matches : items}
      filteredItems={matches}
      itemToStringValue={(p) => p.name}
      value={value}
      open={open && (matches.length > 0 || (!world && !!query.trim()))}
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
          className={world ? 'float-position issuer-position' : 'float-position region-position'}
          align="start"
          sideOffset={6}
          collisionPadding={10}
        >
          <Autocomplete.Popup className="float-surface">
            {!world && !query && items.length > 0 && (
              <div className="region-note">
                共 {items.length} 项，输入名称也可搜索其他国家的省州
              </div>
            )}
            {global && matches.length > 0 && (
              <div className="region-note">其他国家或地区的匹配项，仅填入省 / 州</div>
            )}
            {!world && (
              <Autocomplete.Empty className="region-note">
                没有匹配项，可直接保存输入的内容
              </Autocomplete.Empty>
            )}
            <Autocomplete.List className="choice-list place-list">
              {(p: Place) => (
                <Autocomplete.Item
                  key={p.country + p.code + p.name}
                  value={p}
                  className="choice-item"
                >
                  {p.code ? (
                    <span className="country-code">{p.code}</span>
                  ) : (
                    <MapPin className="option-glyph" />
                  )}
                  <span className="choice-label" title={p.name}>
                    {p.name}
                  </span>
                  {global ? (
                    <small>{countryLabels.get(p.country)}</small>
                  ) : (
                    p.local && <small>{p.local}</small>
                  )}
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
export default function BillingFields({
  card,
  update,
}: {
  card: Card
  update: (value: Billing) => void
}) {
  const data = billingOf(card)
  const country = findCountry(data.country)
  const change = (k: keyof Billing, v: string) => update({ ...data, [k]: v })
  return (
    <div className="billing-fields field-panel">
      <label>
        <span className="billing-name">
          账单全名
          {card.holder && (
            <button
              type="button"
              aria-label="同持卡人"
              onClick={() => change('fullName', card.holder)}
            >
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
            items={country?.regions ?? []}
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
