import { Choice, timeChoices, useSectionMotion } from './Controls'
import { Tooltip } from '@base-ui/react/tooltip'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster, toast } from 'sonner'
import {
  ChevronLeft,
  CreditCard,
  Download,
  Grid2X2,
  Layers,
  LockKeyhole,
  Palette,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Wallet,
  X,
  SearchX,
  KeyRound,
} from 'lucide-react'
import { Library, Assets, collect, brands, type Asset } from './Library'
import { Face } from './Card'
import { ArtDialog, Editor, Modal, Password, RestoreFile } from './Dialogs'
import { Deck, Details, Icon } from './Wallet'
import { emptyCard, type Card } from './model'
import {
  createKey,
  recoveryFields,
  type RecoveryField,
  read,
  write,
  backup,
  openVault,
  seal,
  type Key,
} from './vault'
import 'bank-logo-iconfont/css/ku-icon.css'
import '@fontsource-variable/noto-sans-sc/index.css'
import './style.css'
import './controls.css'

type Screen = 'boot' | 'error' | 'locked' | 'new' | 'ready'
type Panel =
  | 'removeAsset'
  | 'settings'
  | 'add'
  | 'edit'
  | 'create'
  | 'delete'
  | 'art'
  | 'restore'
  | 'verify'
  | 'change'
  | 'setupRecovery'
  | 'reset'
  | 'unavailable'
  | ''
type VaultUpdate = {
  cards: Card[]
  assets: Asset[]
  credentials: Key
  expected: string | null
  message: string
}
type Tab = 'wallet' | 'stars' | 'art'
function Logo() {
  return (
    <span className="logo">
      <img src="./onedeck.svg" alt="" />
      OneDeck
    </span>
  )
}
function App() {
  const [screen, setScreen] = useState<Screen>('boot')
  const [questions, setQuestions] = useState<string[]>([])
  const [pickedLogo, setPickedLogo] = useState(false)
  const [media, setMedia] = useState<Asset[]>([]),
    [pendingMedia, setPendingMedia] = useState<Asset>()
  const [cards, setCards] = useState<Card[]>([]),
    [selected, setSelected] = useState('')
  const [panel, setPanel] = useState<Panel>(''),
    [tab, setTab] = useState<Tab>('wallet')
  const [draft, setDraft] = useState<Card>(),
    [restore, setRestore] = useState('')
  const [grid, setGrid] = useState(false),
    [query, setQuery] = useState(''),
    [flip, setFlip] = useState(false)
  const [busy, setBusy] = useState(false),
    [minutes, setMinutes] = useState(Number(localStorage.getItem('timeout')) || 5)
  const key = useRef<Key | null>(null),
    search = useRef<HTMLInputElement>(null),
    generation = useRef(0)
  const idle = useRef(Date.now()),
    working = useRef(false)
  const motion = useSectionMotion(tab, grid, screen)
  function changeView(next: boolean) {
    if (next !== grid) {
      motion.capture()
      setGrid(next)
    }
  }
  const isNew = screen === 'new'
  const filtered = cards.filter(
    (c) =>
      (tab !== 'stars' || c.favorite) &&
      [c.bank, c.holder, c.number.slice(-4), c.network, c.note, c.type]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const active = filtered.find((c) => c.id === selected) ?? filtered.at(-1)
  const current = cards.find((c) => c.id === selected) ?? cards.at(-1)
  function select(id: string) {
    setSelected(id)
    setFlip(false)
  }
  function go(to: Tab) {
    setTab(to)
    setQuery('')
    setFlip(false)
  }
  function home() {
    go('wallet')
    setGrid(false)
  }
  function step(dir: number) {
    if (active && filtered.length > 1)
      select(filtered[(filtered.indexOf(active) - dir + filtered.length) % filtered.length].id)
  }
  function close() {
    if (!working.current) {
      setPanel('')
      setDraft(undefined)
      setRestore('')
      setPendingMedia(undefined)
    }
  }
  function enter(next: Card[], credentials: Key | null, assets: Asset[] = []) {
    setMedia(assets)
    setPendingMedia(undefined)
    idle.current = Date.now()
    key.current = credentials
    setCards(next)
    select(next.at(-1)?.id || '')
    home()
    setScreen(credentials ? 'ready' : 'new')
    setPanel('')
    setDraft(undefined)
    setRestore('')
  }
  function lock() {
    generation.current++
    key.current = null
    setMedia([])
    setPendingMedia(undefined)
    setScreen('locked')
    setCards([])
    setDraft(undefined)
    setRestore('')
    setPanel('')
    select('')
    home()
    toast.dismiss()
    window.wallet?.clear().catch(() => {})
  }
  async function boot() {
    try {
      if (await read()) setScreen('locked')
      else enter([], null)
    } catch {
      setScreen('error')
    }
  }
  useEffect(() => {
    boot()
    return window.wallet?.onLock(lock)
  }, [])
  useEffect(() => {
    const shouldLock = screen === 'ready' || !!panel
    const activity = () => {
      if (Date.now() - idle.current >= minutes * 60000 && shouldLock) lock()
      idle.current = Date.now()
    }
    const keyboard = (e: KeyboardEvent) => {
      document.body.classList.add('keyboard')
      if (e.ctrlKey && e.key.toLowerCase() === 'l' && (isNew || shouldLock)) {
        e.preventDefault()
        lock()
        return
      }
      if (panel || !['new', 'ready'].includes(screen) || document.querySelector('[role=menu]'))
        return
      if (e.key === 'Escape') {
        if (query) {
          setQuery('')
          search.current?.blur()
        } else setFlip(false)
        return
      }
      if ((e.target as HTMLElement).matches('input,textarea,select')) return
      if (e.key === '/' || (e.ctrlKey && e.key.toLowerCase() === 'k')) {
        e.preventDefault()
        search.current?.focus()
      }
      if (tab === 'art' || grid) return
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    const pointer = () => document.body.classList.remove('keyboard')
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'focus']
    events.forEach((name) => window.addEventListener(name, activity))
    window.addEventListener('keydown', keyboard)
    window.addEventListener('pointerdown', pointer)
    const timer = setInterval(() => {
      if (shouldLock && Date.now() - idle.current >= minutes * 60000) lock()
    }, 1000)
    return () => {
      clearInterval(timer)
      events.forEach((name) => window.removeEventListener(name, activity))
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('pointerdown', pointer)
    }
  })
  async function run(
    task: (g: number) => Promise<void>,
    message = '保存失败，请检查存储空间或重新解锁卡包',
  ) {
    if (working.current) return
    const g = generation.current
    working.current = true
    setBusy(true)
    try {
      await task(g)
    } catch {
      if (g === generation.current) toast.error(message)
    } finally {
      working.current = false
      setBusy(false)
    }
  }
  function commit(
    next: Card[],
    id: string,
    message: string,
    all = false,
    assets = collect(next, media),
  ) {
    run(async (g) => {
      const credentials = key.current
      if (!credentials) return
      const data = await seal(next, credentials, assets)
      if (g !== generation.current) return
      await write(data, credentials, credentials.revision ?? null)
      if (g !== generation.current) return
      setMedia(assets)
      setPendingMedia(undefined)
      setCards(next)
      select(id)
      if (all) home()
      setPanel('')
      setDraft(undefined)
      toast.success(message, { id: 'saved' })
    })
  }
  const update = (item: Card, message: string, all = false) =>
    commit(
      cards.map((c) => (c.id === item.id ? item : c)),
      item.id,
      message,
      all,
    )
  function startAdd(art?: string) {
    setDraft(emptyCard(art))
    setPanel('add')
  }
  function saveCard(c: Card) {
    if (isNew) {
      setDraft(c)
      setPanel('create')
      return
    }
    if (panel === 'add') commit([...cards, c], c.id, '卡片已添加', true)
    else update(c, '修改已保存', true)
  }
  async function saveUpdate(g: number, update: VaultUpdate) {
    const { cards: next, credentials, assets, message, expected } = update
    const data = await seal(next, credentials, assets)
    if (g !== generation.current) return
    await write(data, credentials, expected)
    if (g !== generation.current) return
    enter(next, credentials, assets)
    if (pendingMedia) go('art')
    toast.success(message)
  }
  function create(pass: string, rows: RecoveryField[]) {
    run(async (g) => {
      const next = panel === 'change' ? cards : draft ? [draft] : []
      const assets = collect(next, pendingMedia ? [pendingMedia, ...media] : media)
      const credentials = await createKey(pass, rows)
      if (g !== generation.current) return
      await saveUpdate(g, {
        cards: next,
        assets,
        credentials,
        expected: key.current?.revision ?? null,
        message: panel === 'change' ? '主密码已更新' : '已创建本地加密卡包',
      })
    })
  }
  function forgot(fields: string[]) {
    setQuestions(fields)
    setPanel(fields.length ? 'reset' : 'unavailable')
  }
  function updateRecovery(pass: string, rows: RecoveryField[]) {
    run(async (g) => {
      const resetting = panel === 'reset'
      const raw = restore || (await read())
      if (!raw) throw Error()
      let vault
      try {
        vault = await openVault(resetting ? rows : pass, raw)
      } catch {
        if (g === generation.current)
          toast.error(
            resetting ? '辅助信息不匹配或卡包文件无法读取' : '主密码不正确或卡包文件无法读取',
          )
        return
      }
      if (g !== generation.current) return
      const credentials = await createKey(pass, rows)
      if (g !== generation.current) return
      await saveUpdate(g, {
        cards: vault.cards,
        assets: vault.assets,
        credentials,
        expected: (restore ? key.current : vault.credentials)?.revision ?? null,
        message: resetting
          ? restore
            ? '已恢复备份并重设主密码'
            : '主密码已重设'
          : rows.length
            ? '辅助信息已保存'
            : '辅助信息已移除',
      })
    })
  }
  function unlock(pass: string) {
    run(
      async (g) => {
        const raw = restore || (await read())
        if (!raw) throw Error()
        const { credentials, cards: next, assets } = await openVault(pass, raw)
        if (g !== generation.current) return
        if (panel === 'verify') {
          setPanel('change')
          return
        }
        if (restore) await write(raw, credentials, key.current?.revision ?? null)
        if (g === generation.current) enter(next, credentials, assets)
      },
      restore ? '恢复失败，请检查备份文件、主密码和存储空间' : '主密码不正确或卡包文件无法读取',
    )
  }
  function pickArt(art: string) {
    setPickedLogo(false)
    if (!current) return startAdd(art)
    setDraft({ ...current, art })
    setPanel('art')
  }
  function pickBrand(logo: string, name: string, skin?: string) {
    setPickedLogo(true)
    if (!current) {
      setDraft({ ...emptyCard(skin), bank: name, logo })
      setPanel('add')
      return
    }
    setDraft({ ...current, logo, art: skin || current.art })
    setPanel('art')
  }
  function addAsset(a: Asset) {
    if (media.some((v) => v.kind === a.kind && v.src === a.src)) {
      toast.info('素材已在库中')
      return
    }
    if (isNew) {
      setPendingMedia(a)
      setDraft(undefined)
      setPanel('create')
    } else commit(cards, selected, '已加入素材库', false, [a, ...media])
  }
  function beginRestore(data: string) {
    setRestore(data)
    setPanel('restore')
  }
  const fields = key.current?.recovery?.fields
  const recoveryDialog =
    panel === 'reset' ? (
      <Modal title="重设主密码" close={close}>
        <Password
          creating
          mode="reset"
          fields={questions}
          submit={updateRecovery}
          action={restore ? '确认恢复并重设主密码' : '重设主密码并解锁'}
          busy={busy}
          info={
            restore
              ? '填写导出备份时设置的辅助信息。确认后，备份将替换本机卡包。'
              : '填写全部辅助信息，大小写和日期格式需与设置时一致。重设后会保留卡片和素材。'
          }
        />
      </Modal>
    ) : panel === 'unavailable' ? (
      <Modal title="尚未设置辅助信息" close={close}>
        <div className="settings">
          <p>请先用原主密码解锁卡包，再到「设置」中添加辅助信息，供下次忘记密码时使用。</p>
          <button className="btn primary" onClick={close}>
            返回解锁
          </button>
        </div>
      </Modal>
    ) : null
  if (screen === 'boot') return null
  if (screen === 'error')
    return (
      <div className="gate">
        <Logo />
        <p>无法读取本地卡包，请检查存储权限。</p>
        <button className="btn secondary" onClick={boot}>
          重试
        </button>
      </div>
    )
  if (screen === 'locked')
    return (
      <div className="gate">
        <Logo />
        <div className="lock-box">
          <LockKeyhole />
          <h1>卡包已锁定</h1>
          <Unlock
            key={generation.current}
            busy={busy}
            unlock={unlock}
            forgot={forgot}
            onEmpty={() => enter([], null)}
          />
        </div>
        {recoveryDialog}
      </div>
    )
  const heading = tab === 'art' ? '素材库' : tab === 'stars' ? '我的收藏' : '我的卡包'
  return (
    <Assets.Provider value={media}>
      {recoveryDialog}
      <header className="top">
        <div className="top-inner">
          <button className="home-link" onClick={home}>
            <Logo />
          </button>
          <nav ref={motion.nav}>
            <span ref={motion.mark} className="nav-mark" aria-hidden="true" />
            {(
              [
                ['wallet', '卡包', Wallet],
                ['stars', '收藏', Star],
                ['art', '素材库', Palette],
              ] as const
            ).map(([id, label, Symbol]) => (
              <button
                key={id}
                aria-current={tab === id ? 'page' : undefined}
                className={tab === id ? 'on' : ''}
                onClick={() => go(id)}
              >
                <Symbol />
                {label}
              </button>
            ))}
          </nav>
          <div className="top-actions">
            {!isNew && (
              <Icon label="锁定卡包 (Ctrl+L)" onClick={lock}>
                <LockKeyhole />
              </Icon>
            )}
            <Icon label="设置" onClick={() => setPanel('settings')}>
              <Settings />
            </Icon>
            {(tab !== 'wallet' || cards.length > 0) && (
              <>
                <i />
                <button className="btn primary add" onClick={() => startAdd()}>
                  <Plus />
                  添加卡片
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <main ref={motion.content}>
        <div className="toolbar">
          <div className="title">
            <h1>{heading}</h1>
            {tab !== 'art' && <span>{filtered.length}</span>}
          </div>
          {tab !== 'art' && cards.length > 0 ? (
            <div className="controls">
              <div className="search">
                <Search />
                <input
                  aria-label="搜索卡片"
                  placeholder="搜索卡片"
                  ref={search}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setFlip(false)
                  }}
                />
                {query ? (
                  <Icon
                    label="清除搜索"
                    onClick={() => {
                      setQuery('')
                      search.current?.focus()
                    }}
                  >
                    <X />
                  </Icon>
                ) : (
                  <kbd>/</kbd>
                )}
              </div>
              <div className="views" data-grid={grid}>
                <Icon
                  cls={!grid ? 'chosen' : ''}
                  label="堆叠视图"
                  onClick={() => changeView(false)}
                >
                  <Layers />
                </Icon>
                <Icon cls={grid ? 'chosen' : ''} label="网格视图" onClick={() => changeView(true)}>
                  <Grid2X2 />
                </Icon>
              </div>
            </div>
          ) : null}
        </div>
        {tab === 'art' ? (
          <Library
            pickArt={pickArt}
            pickBrand={pickBrand}
            add={addAsset}
            remove={(a) => {
              setPendingMedia(a)
              setPanel('removeAsset')
            }}
          />
        ) : !active ? (
          <section className="empty">
            {query ? <SearchX /> : tab === 'stars' ? <Star /> : <CreditCard />}
            <h2>
              {query
                ? '没有匹配的卡片'
                : tab === 'stars'
                  ? '还没有收藏的卡片'
                  : '添加你的第一张卡片'}
            </h2>
            {query ? (
              <button className="btn secondary" onClick={() => setQuery('')}>
                清除搜索
              </button>
            ) : tab === 'stars' ? (
              <button className="btn secondary" onClick={home}>
                返回卡包
              </button>
            ) : (
              <div className="empty-actions">
                <button className="btn primary" onClick={() => startAdd()}>
                  <Plus />
                  添加卡片
                </button>
                {isNew && <RestoreFile load={beginRestore} />}
              </div>
            )}
          </section>
        ) : grid ? (
          <div className="grid">
            {filtered
              .slice()
              .reverse()
              .map((c) => (
                <Face
                  key={c.id}
                  mini
                  card={c}
                  onClick={() => {
                    select(c.id)
                    changeView(false)
                  }}
                />
              ))}
          </div>
        ) : (
          <div className="workspace">
            <Deck
              cards={filtered}
              active={active}
              select={select}
              step={step}
              flip={flip}
              toggle={() => setFlip(!flip)}
            />
            <Details
              card={active}
              edit={() => {
                setDraft(active)
                setPanel('edit')
              }}
              art={() => {
                setDraft(active)
                setPanel('art')
              }}
              remove={() => setPanel('delete')}
              fav={() =>
                update(
                  { ...active, favorite: !active.favorite },
                  active.favorite ? '已取消收藏' : '已添加到收藏',
                )
              }
              toggle={() => setFlip(!flip)}
              top={() =>
                commit([...cards.filter((c) => c !== active), active], active.id, '已设为首张卡')
              }
              isTop={active === cards.at(-1)}
              settings={() => setPanel('settings')}
            />
          </div>
        )}
      </main>
      {(panel === 'add' || panel === 'edit') && draft && (
        <Editor
          initial={draft}
          edit={panel === 'edit'}
          close={close}
          save={saveCard}
          busy={busy}
          needsPassword={isNew}
        />
      )}
      {panel === 'art' && draft && (
        <ArtDialog
          card={draft}
          close={close}
          save={(c) => update(c, '卡面已更新', tab === 'art')}
          busy={busy}
          cards={cards}
          choose={tab === 'art'}
          branded={tab === 'art' && pickedLogo}
          newCard={(c) => {
            setDraft({
              ...emptyCard(c.art),
              logo: c.logo,
              bank:
                brands.find((b) => b[0] === c.logo)?.[1] ||
                media.find((a) => a.src === c.logo)?.name ||
                '',
            })
            setPanel('add')
          }}
        />
      )}
      {panel === 'settings' && (
        <Modal title="卡包设置" close={close}>
          <div className="settings">
            <div className="info-box">
              <ShieldCheck />
              <div>
                <b>{isNew ? '尚未创建本地卡包' : '本地加密卡包'}</b>
                <p>卡片、图片和地址都在本机处理，无需联网，不会上传。</p>
                <p>
                  {isNew
                    ? '添加第一张卡片时设置主密码，卡片和素材会加密保存在本机。'
                    : fields
                      ? '已设置辅助信息。忘记主密码时，可在锁定页填写全部字段来重设密码。'
                      : '尚未设置辅助信息。添加后，忘记主密码时可以验证身份并重设密码。'}
                </p>
              </div>
            </div>
            <label className="setting-row">
              闲置自动锁定
              <Choice
                label="闲置自动锁定"
                value={String(minutes)}
                options={timeChoices}
                onChange={(v) => {
                  setMinutes(+v)
                  localStorage.setItem('timeout', v)
                }}
              />
            </label>
            {!isNew && (
              <>
                <button className="btn secondary" onClick={() => setPanel('verify')}>
                  <KeyRound />
                  修改主密码
                </button>
                <button className="btn secondary" onClick={() => setPanel('setupRecovery')}>
                  <ShieldCheck />
                  {fields ? '管理辅助信息' : '设置辅助信息'}
                </button>
                <button
                  className="btn secondary"
                  onClick={() =>
                    run(async () => {
                      if (await backup()) toast.success('已导出加密备份')
                    }, '备份失败，请检查保存位置')
                  }
                >
                  <Download />
                  导出加密备份
                </button>
              </>
            )}
            <RestoreFile load={beginRestore} />
            <button className="btn primary" onClick={isNew ? () => startAdd() : lock}>
              {isNew ? (
                <>
                  <Plus />
                  添加卡片
                </>
              ) : (
                <>
                  <LockKeyhole />
                  立即锁定
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
      {panel === 'removeAsset' && pendingMedia && (
        <Modal title="删除素材" close={close}>
          {cards.some((c) => c[pendingMedia.kind] === pendingMedia.src) ? (
            <p>
              这份素材仍有卡片在使用。请先为这些卡片更换
              {pendingMedia.kind === 'art' ? '卡面' : '标志'}。
            </p>
          ) : (
            <>
              <p>确定从素材库删除「{pendingMedia.name}」？</p>
              <div className="confirm">
                <button className="btn secondary" onClick={close}>
                  取消
                </button>
                <button
                  className="btn destructive"
                  onClick={() =>
                    commit(
                      cards,
                      selected,
                      '素材已删除',
                      false,
                      media.filter((a) => a !== pendingMedia),
                    )
                  }
                >
                  确认删除
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
      {panel === 'delete' && active && (
        <Modal title="删除卡片" close={close}>
          <p>
            确定删除 {active.bank}（尾号 {active.number.slice(-4)}）？此操作无法撤销。
          </p>
          <div className="confirm">
            <button className="btn secondary" onClick={close}>
              取消
            </button>
            <button
              className="btn destructive"
              disabled={busy}
              onClick={() =>
                commit(
                  cards.filter((c) => c !== active),
                  '',
                  '卡片已删除',
                )
              }
            >
              确认删除
            </button>
          </div>
        </Modal>
      )}
      {panel === 'create' && (
        <Modal title="设置主密码" close={close}>
          <Password
            creating
            mode="offer"
            action={pendingMedia ? '加密并保存素材' : '加密并保存卡片'}
            submit={create}
            busy={busy}
            info={
              pendingMedia
                ? '自定义素材和卡片将保存在同一个加密卡包中。请妥善保管主密码。'
                : undefined
            }
          />
          {!pendingMedia && (
            <button className="back-link" onClick={() => setPanel('add')}>
              <ChevronLeft />
              返回编辑
            </button>
          )}
        </Modal>
      )}
      {panel === 'verify' && (
        <Modal title="验证当前主密码" close={close}>
          <Password submit={unlock} action="下一步" busy={busy} />
        </Modal>
      )}
      {panel === 'setupRecovery' && (
        <Modal title={fields ? '管理辅助信息' : '设置辅助信息'} close={close}>
          <Password
            mode="setup"
            fields={fields}
            submit={updateRecovery}
            action="保存辅助信息"
            busy={busy}
            info={
              fields
                ? '原字段值不会显示。请输入当前主密码，并重新填写所有要保留的字段值。'
                : undefined
            }
          />
        </Modal>
      )}
      {panel === 'change' && (
        <Modal key="change" title="设置新主密码" close={close}>
          <Password
            creating
            mode={fields ? 'change' : undefined}
            fields={fields}
            submit={create}
            action="更新主密码"
            busy={busy}
            info={
              fields
                ? '请重新填写要保留的辅助信息，也可以设置新值。旧备份仍使用导出时的密码和辅助信息。'
                : '现有备份仍需使用原主密码打开。'
            }
          />
        </Modal>
      )}
      {panel === 'restore' && (
        <Modal title="恢复加密卡包" close={close}>
          <Password
            submit={unlock}
            action={isNew ? '恢复备份' : '确认替换并恢复'}
            busy={busy}
            info={
              isNew
                ? '输入导出备份时使用的主密码。'
                : '恢复将替换本机所有卡片。请先确保已备份当前卡包，再输入备份的主密码。'
            }
          />
          {recoveryFields(restore).length > 0 && (
            <button
              className="recovery-link full"
              disabled={busy}
              onClick={() => forgot(recoveryFields(restore))}
            >
              使用辅助信息重设备份密码
            </button>
          )}
        </Modal>
      )}
    </Assets.Provider>
  )
}
function Unlock({
  busy,
  unlock,
  forgot,
  onEmpty,
}: {
  busy: boolean
  unlock: (s: string) => void
  onEmpty: () => void
  forgot: (fields: string[]) => void
}) {
  const [status, set] = useState<string[] | null>(null)
  useEffect(() => {
    read()
      .then((v) => (v ? set(recoveryFields(v)) : onEmpty()))
      .catch(() => {
        set([])
        toast.error('卡包读取失败，请检查卡包文件')
      })
  }, [])
  return status === null ? null : (
    <>
      <Password submit={unlock} action="解锁卡包" busy={busy} />
      <button className="recovery-link" disabled={busy} onClick={() => forgot(status)}>
        忘记密码？
      </button>
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <>
    <Tooltip.Provider delay={400} closeDelay={0} timeout={350}>
      <App />
    </Tooltip.Provider>
    <Toaster
      position="bottom-center"
      duration={1900}
      toastOptions={{ style: { fontFamily: 'inherit', fontSize: 14 } }}
    />
  </>,
)
