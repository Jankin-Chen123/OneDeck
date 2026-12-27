import './billing.css'
import { billingOf, billingKeys, type Billing } from './model'
import { CreditCard, MapPin } from 'lucide-react'
import { Choice, IssuerField, networkChoices, typeChoices, cardChoices } from './Controls'
import { lazy, Suspense, useRef, useContext, useState, type ReactNode } from 'react'
import { Dialog } from '@base-ui/react/dialog'
import { Check, Eye, EyeOff, LockKeyhole, Plus, Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { artStyle, artworks, grouped, schemes, types, type Card } from './model'
import { Assets, LogoChooser, matchBrand } from './Library'
import { LocalImage } from './LocalImage'
import { imageHint } from './images'
import { Face } from './Card'
import { fieldError, maxFields, type RecoveryField } from './vault'

const BillingFields = lazy(() => import('./Billing'))

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="overlay" />
        <Dialog.Popup aria-describedby={undefined} className={'modal' + (wide ? ' wide' : '')}>
          <div className="modal-top">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="关闭" className="icon">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Password({
  submit,
  creating = false,
  action,
  busy,
  info,
  mode,
  fields = [],
}: {
  submit: (pass: string, rows: RecoveryField[]) => void
  creating?: boolean
  action: string
  busy: boolean
  info?: string
  mode?: 'offer' | 'setup' | 'reset' | 'change'
  fields?: string[]
}) {
  const resetting = mode === 'reset'
  const [pass, setPass] = useState(''),
    [repeat, setRepeat] = useState(''),
    [show, setShow] = useState(false)
  const [enabled, setEnabled] = useState(!!mode && mode !== 'offer')
  const [visible, setVisible] = useState(false)
  const [rows, setRows] = useState(() =>
    (fields.length ? fields : ['', '']).map((name, id) => ({ id, name, value: '' })),
  )
  const nextId = useRef(rows.length)
  function edit(id: number, patch: Partial<RecoveryField>) {
    setRows((items) => items.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }
  const toggleValues = (
    <button type="button" className="recovery-link" onClick={() => setVisible(!visible)}>
      {visible ? <EyeOff /> : <Eye />}
      {visible ? '隐藏内容' : '显示内容'}
    </button>
  )
  return (
    <form
      className="password"
      onSubmit={(e) => {
        e.preventDefault()
        if (creating && pass.trim().length < 10) return void toast.error('请使用至少 10 位的主密码')
        if (creating && repeat !== pass) return void toast.error('两次输入的密码不一致')
        const error = enabled && fieldError(rows)
        if (error) return void toast.error(error)
        submit(pass, enabled ? rows : [])
      }}
    >
      {info && <p>{info}</p>}
      {resetting && (
        <div className="recovery-fields">
          <div className="recovery-heading">
            <b>辅助信息</b>
            {toggleValues}
          </div>
          {rows.map(({ id, name, value }, i) => (
            <label key={id}>
              {name}
              <input
                autoFocus={i === 0}
                required
                autoComplete="off"
                spellCheck={false}
                type={visible ? 'text' : 'password'}
                value={value}
                maxLength={256}
                placeholder="输入设置时的内容"
                onChange={(e) => edit(id, { value: e.target.value })}
              />
            </label>
          ))}
        </div>
      )}
      <label>
        {resetting ? '新主密码' : '主密码'}
        <div className="pass-input">
          <input
            autoFocus={!resetting}
            required
            type={show ? 'text' : 'password'}
            placeholder={creating ? '至少 10 位，请妥善保管' : '输入主密码'}
            value={pass}
            maxLength={256}
            onChange={(e) => setPass(e.target.value)}
            autoComplete="off"
          />
          <button
            type="button"
            className="icon"
            aria-label={show ? '隐藏密码' : '显示密码'}
            onClick={() => setShow(!show)}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        </div>
      </label>
      {creating && (
        <label>
          {resetting ? '确认新主密码' : '确认主密码'}
          <input
            required
            type={show ? 'text' : 'password'}
            placeholder="再次输入主密码"
            value={repeat}
            maxLength={256}
            onChange={(e) => setRepeat(e.target.value)}
            autoComplete="off"
          />
        </label>
      )}
      {mode && !resetting && (
        <>
          {(mode === 'offer' || fields.length > 0) && (
            <label className="recovery-check">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
              />
              {mode === 'offer' ? '设置辅助信息，用于忘记密码时验证身份' : '启用辅助信息找回密码'}
            </label>
          )}
          {enabled ? (
            <div className="recovery-fields">
              <div className="recovery-heading">
                <b>自定义辅助信息</b>
                {toggleValues}
              </div>
              {rows.map(({ id, name, value }, i) => (
                <div className="recovery-row" key={id}>
                  <label>
                    {i === 0 && '字段名'}
                    <input
                      required
                      aria-label={'字段名 ' + (i + 1)}
                      autoComplete="off"
                      placeholder={i === 0 ? '如 姓名' : i === 1 ? '如 出生日期' : '自定义名称'}
                      maxLength={48}
                      value={name}
                      onChange={(e) => edit(id, { name: e.target.value })}
                    />
                  </label>
                  <label>
                    {i === 0 && '字段值'}
                    <input
                      required
                      aria-label={'字段值 ' + (i + 1)}
                      type={visible ? 'text' : 'password'}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="填写内容"
                      maxLength={256}
                      value={value}
                      onChange={(e) => edit(id, { value: e.target.value })}
                    />
                  </label>
                  <button
                    type="button"
                    className="icon"
                    aria-label={'删除字段 ' + (i + 1)}
                    disabled={rows.length === 1}
                    onClick={() => setRows(rows.filter((row) => row.id !== id))}
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
              {rows.length < maxFields && (
                <button
                  className="recovery-link add-field"
                  type="button"
                  onClick={() => setRows([...rows, { id: nextId.current++, name: '', value: '' }])}
                >
                  <Plus />
                  添加字段
                </button>
              )}
            </div>
          ) : (
            fields.length > 0 && <p>保存后将移除所有辅助信息，忘记主密码时将无法重设。</p>
          )}
        </>
      )}
      <button className="primary btn full" disabled={busy}>
        <LockKeyhole />
        {busy ? '处理中…' : mode === 'setup' && !enabled ? '确认移除辅助信息' : action}
      </button>
    </form>
  )
}
export function ArtPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const assets = useContext(Assets).filter((a) => a.kind === 'art')
  return (
    <div className="picker">
      <div className="swatch-header">
        <b>{artworks.find((a) => a[0] === value)?.[1] || '自定义卡面'}</b>
        <LocalImage kind="art" onChange={onChange} />
      </div>
      <p className="image-hint">{imageHint('art')}</p>
      <div className="swatches">
        {[...assets.map((a) => [a.src, a.name]), ...artworks].map(([id, title]) => (
          <button
            key={id}
            type="button"
            title={title}
            aria-label={title}
            aria-pressed={id === value}
            onClick={() => onChange(id)}
            style={artStyle(id)}
          >
            {value === id && <Check />}
          </button>
        ))}
      </div>
    </div>
  )
}
export function ArtDialog({
  card,
  close,
  save,
  busy,
  cards,
  choose,
  newCard,
  branded,
}: {
  card: Card
  close: () => void
  save: (c: Card) => void
  busy: boolean
  cards: Card[]
  choose: boolean
  branded: boolean
  newCard?: (card: Card) => void
}) {
  const [art, setArt] = useState(card.art),
    [id, setId] = useState(card.id)
  const [logo, setLogo] = useState(card.logo)
  const target = cards.find((c) => c.id === id) ?? card
  return (
    <Modal title="更换卡面" close={close}>
      <div className="preview">
        <Face card={{ ...target, art, logo }} />
      </div>
      {choose && (
        <label className="target">
          应用到
          <Choice
            value={id}
            label="应用到"
            options={cardChoices(cards)}
            onChange={(id) => {
              setId(id)
              if (!branded) setLogo(cards.find((c) => c.id === id)?.logo)
            }}
          />
        </label>
      )}
      <LogoChooser card={{ ...target, logo }} onChange={(v) => setLogo(v)} />
      <ArtPicker value={art} onChange={setArt} />
      <button
        className="btn primary full"
        disabled={busy}
        onClick={() => save({ ...target, art, logo })}
      >
        应用卡面
      </button>
      {choose && newCard && (
        <button className="back-link" onClick={() => newCard({ ...target, logo, art })}>
          用此设计添加新卡
        </button>
      )}
    </Modal>
  )
}
export function Editor({
  initial,
  edit,
  close,
  save,
  busy,
  needsPassword,
}: {
  initial: Card
  edit: boolean
  close: () => void
  save: (card: Card) => void
  busy: boolean
  needsPassword: boolean
}) {
  const [c, set] = useState(initial)
  const [billing, setBilling] = useState(false)
  const custom = useContext(Assets).filter((a) => a.kind === 'logo')
  const chosen = useRef(edit || !!initial.logo || initial.art !== 'tide')
  const change = (key: keyof Card, v: string) => set((old) => ({ ...old, [key]: v }))
  const [show, setShow] = useState(false)
  return (
    <Modal title={edit ? '编辑卡片' : '添加卡片'} close={close} wide>
      <form
        autoComplete="off"
        className="editor"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          const invalid = (reason: string) => {
            setBilling(false)
            toast.error(reason)
          }
          if (!c.bank.trim()) return invalid('请输入发卡机构')
          if (c.number.length < 12 || c.number.length > 19)
            return invalid('卡号应为 12 到 19 位数字')
          if (c.expiry && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(c.expiry))
            return invalid('有效期请填写 MM/YY')
          if (c.cvv && !/^\d{3,4}$/.test(c.cvv)) return invalid('安全码应为 3 或 4 位数字')
          const bill = billingOf(c)
          for (const k of billingKeys) bill[k] = bill[k].trim()
          save({
            ...c,
            billing: bill,
            bank: c.bank.trim(),
            holder: c.holder.trim(),
            note: c.note.trim(),
            address: bill.line1,
          })
        }}
      >
        <div className="style-column">
          <Face card={c} />
          <LogoChooser
            card={c}
            onChange={(logo, name, skin) => {
              set({
                ...c,
                logo,
                bank: c.bank || name || '',
                art: !chosen.current && skin ? skin : c.art,
              })
              chosen.current = true
            }}
          />
          <ArtPicker
            value={c.art}
            onChange={(v) => {
              chosen.current = true
              change('art', v)
            }}
          />
        </div>
        <div className="fields">
          <div className="editor-switch" data-billing={billing}>
            <button type="button" aria-pressed={!billing} onClick={() => setBilling(false)}>
              <CreditCard />
              卡片信息
            </button>
            <button type="button" aria-pressed={billing} onClick={() => setBilling(true)}>
              <MapPin />
              账单地址
            </button>
          </div>
          {billing ? (
            <Suspense fallback={<span className="explain">正在加载账单地址…</span>}>
              <BillingFields
                card={c}
                update={(b: Billing) => set({ ...c, address: b.line1, billing: b })}
              />
            </Suspense>
          ) : (
            <div className="field-panel card-fields">
              <label>
                发卡机构
                <IssuerField
                  custom={custom}
                  value={c.bank}
                  onChange={(bank) => {
                    const b = matchBrand(bank)
                    const own = custom.find(
                      (a) => a.name.toLowerCase() === bank.trim().toLowerCase(),
                    )
                    set({
                      ...c,
                      bank,
                      logo: chosen.current ? c.logo : own?.src,
                      art: chosen.current ? c.art : b?.[2] || 'tide',
                    })
                  }}
                />
              </label>

              <div className="pair">
                <label>
                  卡组织
                  <Choice
                    label="卡组织"
                    value={c.network}
                    options={networkChoices(schemes)}
                    onChange={(v) => change('network', v)}
                  />
                </label>
                <label>
                  卡片类型
                  <Choice
                    label="卡片类型"
                    value={c.type}
                    options={typeChoices(types)}
                    onChange={(v) => change('type', v)}
                  />
                </label>
              </div>
              <label>
                卡号
                <input
                  inputMode="numeric"
                  required
                  placeholder="0000 0000 0000 0000"
                  value={grouped(c.number)}
                  onChange={(e) => {
                    const n = e.target.value.replace(/\D/g, '').slice(0, 19)
                    const network = /^4/.test(n)
                      ? 'Visa'
                      : /^(5[1-5]|2[2-7])/.test(n)
                        ? 'Mastercard'
                        : /^3[47]/.test(n)
                          ? 'American Express'
                          : /^62/.test(n)
                            ? '银联'
                            : /^35/.test(n)
                              ? 'JCB'
                              : ''
                    set({ ...c, number: n, network: network || c.network })
                  }}
                />
              </label>
              <label>
                持卡人
                <input
                  value={c.holder}
                  maxLength={48}
                  placeholder="卡面姓名（选填）"
                  onChange={(e) => change('holder', e.target.value)}
                />
              </label>
              <div className="pair">
                <label>
                  有效期
                  <input
                    inputMode="numeric"
                    placeholder="MM/YY"
                    value={c.expiry}
                    onChange={(e) =>
                      change(
                        'expiry',
                        e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 4)
                          .replace(/^(\d{2})(\d)/, '$1/$2'),
                      )
                    }
                  />
                </label>
                <label>
                  安全码
                  <div className="pass-input">
                    <input
                      type={show ? 'text' : 'password'}
                      autoComplete="new-password"
                      inputMode="numeric"
                      placeholder="选填"
                      value={c.cvv}
                      onChange={(e) => change('cvv', e.target.value.replace(/\D/g, '').slice(0, 4))}
                    />
                    <button
                      type="button"
                      aria-label="切换安全码显示"
                      className="icon"
                      onClick={() => setShow(!show)}
                    >
                      {show ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </label>
              </div>

              <label>
                备注
                <input
                  value={c.note}
                  maxLength={100}
                  placeholder="如订阅、出差（选填）"
                  onChange={(e) => change('note', e.target.value)}
                />
              </label>
              <small className="explain">
                安全码可留空，填写后将随卡包加密保存。请勿录入取款密码或短信验证码。
              </small>
            </div>
          )}
          <button className="btn primary full" disabled={busy}>
            {needsPassword ? '下一步，设置主密码' : edit ? '保存修改' : '保存卡片'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
export function RestoreFile({ load }: { load: (value: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        hidden
        type="file"
        ref={ref}
        accept=".onedeck,.mycards"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try {
            if (file.size > 100 * 1024 * 1024) throw Error()
            const raw = await file.text()
            if (!JSON.parse(raw).box) throw Error()
            load(raw)
          } catch {
            toast.error('无法读取此卡包文件')
          }
        }}
      />
      <button type="button" className="btn secondary" onClick={() => ref.current?.click()}>
        <Upload />
        从备份恢复
      </button>
    </>
  )
}
