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
import { demo, emptyCard, type Card } from './model'
import { derive, read, write, backup, openVault, seal, type Key } from './vault'
import 'bank-logo-iconfont/css/ku-icon.css'
import '@fontsource-variable/noto-sans-sc/index.css'
import './style.css'
import './controls.css'

type Screen = 'boot' | 'error' | 'locked' | 'demo' | 'ready'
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
  | ''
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
  const isDemo = screen === 'demo'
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
    setScreen(credentials ? 'ready' : 'demo')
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
      else enter(demo, null)
    } catch {
      setScreen('error')
    }
  }
  useEffect(() => {
    boot()
    return window.wallet?.onLock(lock)
  }, [])
  useEffect(() => {
    const activity = () => {
      if (Date.now() - idle.current >= minutes * 60000 && (screen === 'ready' || (isDemo && panel)))
        lock()
      idle.current = Date.now()
    }
    const keyboard = (e: KeyboardEvent) => {
      document.body.classList.add('keyboard')
      if (e.ctrlKey && e.key.toLowerCase() === 'l' && ['demo', 'ready'].includes(screen)) {
        e.preventDefault()
        lock()
        return
      }
      if (panel || !['demo', 'ready'].includes(screen) || document.querySelector('[role=menu]')) return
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
      if ((screen === 'ready' || (isDemo && panel)) && Date.now() - idle.current >= minutes * 60000)
        lock()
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
    message = '保存失败，请检查本机存储空间后重试',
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
      if (key.current) {
        const data = await seal(next, key.current, assets)
        if (g !== generation.current) return
        await write(data)
      } else if (!isDemo) return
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
    if (isDemo) {
      setDraft(c)
      setPanel('create')
      return
    }
    if (panel === 'add') commit([...cards, c], c.id, '卡片已添加', true)
    else update(c, '修改已保存', true)
  }
  function create(pass: string) {
    run(async (g) => {
      const credentials = await derive(pass)
      const next = panel === 'change' ? cards : draft ? [draft] : []
      const assets = collect(next, pendingMedia ? [pendingMedia, ...media] : media)
      const data = await seal(next, credentials, assets)
      if (g !== generation.current) return
      await write(data)
      if (g !== generation.current) return
      enter(next, credentials, assets)
      if (pendingMedia) go('art')
      toast.success(panel === 'change' ? '主密码已更新' : '已创建本地加密卡包')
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
        if (restore) await write(raw)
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
    if (!current || isDemo) {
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
    if (isDemo) {
      setPendingMedia(a)
      setDraft(undefined)
      setPanel('create')
    } else commit(cards, selected, '已加入素材库', false, [a, ...media])
  }
  function beginRestore(data: string) {
    setRestore(data)
    setPanel('restore')
  }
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
          <Unlock busy={busy} unlock={unlock} showDemo={() => enter(demo, null)} />
        </div>
      </div>
    )
  const heading = tab === 'art' ? '素材库' : tab === 'stars' ? '我的收藏' : '我的卡包'
  return (
    <Assets.Provider value={media}>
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
            <Icon label="锁定卡包 (Ctrl+L)" onClick={lock}>
              <LockKeyhole />
            </Icon>
            <Icon label="设置" onClick={() => setPanel('settings')}>
              <Settings />
            </Icon>
            <i />
            <button className="btn primary add" onClick={() => startAdd()}>
              <Plus />
              添加卡片
            </button>
          </div>
        </div>
      </header>
      <main ref={motion.content}>
        <div className="toolbar">
          <div className="title">
            <h1>{heading}</h1>
            {tab !== 'art' && <span>{filtered.length}</span>}
          </div>
          {tab !== 'art' ? (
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
                <Icon cls={!grid ? 'chosen' : ''} label="堆叠视图" onClick={() => changeView(false)}>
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
              {query ? '没有匹配的卡片' : tab === 'stars' ? '还没有收藏的卡片' : '添加你的第一张卡片'}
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
              <button className="btn primary" onClick={() => startAdd()}>
                <Plus />
                添加卡片
              </button>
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
              demo={isDemo}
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
          isDemo={isDemo}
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
                <b>{isDemo ? '正在体验示例卡包' : '本地加密卡包'}</b>
                <p>
                  {isDemo
                    ? '示例卡片仅供体验，修改只在本次会话生效。添加自己的卡片时即可设置主密码。'
                    : '本机使用 AES-256-GCM 加密。主密码无法找回，请妥善保管并定期导出加密备份。'}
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
            {!isDemo && (
              <>
                <button className="btn secondary" onClick={() => setPanel('verify')}>
                  <KeyRound />
                  修改主密码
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
            <button className="btn primary" onClick={isDemo ? () => startAdd() : lock}>
              {isDemo ? (
                <>
                  <Plus />
                  添加个人卡片
                </>
              ) : (
                <>
                  <LockKeyhole />
                  立即锁定
                </>
              )}
            </button>
            <p className="hint">
              左右方向键切卡，按 / 搜索，Ctrl + L 锁定。
              {window.wallet
                ? '复制的内容将在 30 秒后从当前剪贴板清除，剪贴板历史可能保留副本。'
                : '浏览器版请手动清理剪贴板。'}
            </p>
          </div>
        </Modal>
      )}
      {panel === 'removeAsset' && pendingMedia && (
        <Modal title="删除素材" close={close}>
          {cards.some((c) => c[pendingMedia.kind] === pendingMedia.src) ? (
            <p>
              这份素材仍有卡片在使用。请先为这些卡片更换{pendingMedia.kind === 'art' ? '卡面' : '标志'}。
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
            action={pendingMedia ? '加密并保存素材' : '加密并保存卡片'}
            submit={create}
            busy={busy}
            info={
              pendingMedia
                ? '自定义素材和卡片将保存在同一个加密卡包中。请妥善保管主密码。'
                : '只将这张卡存入个人卡包，其他示例卡不会保留。主密码无法找回，请妥善保管。'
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
      {panel === 'change' && (
        <Modal key="change" title="设置新主密码" close={close}>
          <Password
            creating
            submit={create}
            action="更新主密码"
            busy={busy}
            info="现有备份仍需使用原主密码打开。"
          />
        </Modal>
      )}
      {panel === 'restore' && (
        <Modal title="恢复加密卡包" close={close}>
          <Password
            submit={unlock}
            action={isDemo ? '恢复备份' : '确认替换并恢复'}
            busy={busy}
            info={
              isDemo
                ? '输入导出备份时使用的主密码。'
                : '恢复将替换本机所有卡片。请先确保已备份当前卡包，再输入备份的主密码。'
            }
          />
        </Modal>
      )}
    </Assets.Provider>
  )
}
function Unlock({
  busy,
  unlock,
  showDemo,
}: {
  busy: boolean
  unlock: (s: string) => void
  showDemo: () => void
}) {
  const [exists, set] = useState<boolean | null>(null)
  useEffect(() => {
    read()
      .then((v) => set(!!v))
      .catch(() => toast.error('卡包读取失败'))
  }, [])
  return exists === null ? null : exists ? (
    <Password submit={unlock} action="解锁卡包" busy={busy} />
  ) : (
    <button className="btn primary full" onClick={showDemo}>
      打开示例卡包
    </button>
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
