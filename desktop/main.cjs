const { app, BrowserWindow, ipcMain, clipboard, session, powerMonitor, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs/promises')
const { pathToFileURL } = require('node:url')
const home = path.join(__dirname, '../dist/index.html')
let win, recent, timer
app.setName('OneDeck')
app.commandLine.appendSwitch('disable-background-networking')
app.commandLine.appendSwitch('disable-component-update')
app.commandLine.appendSwitch('dns-prefetch-disable')
// Keep the original vault and single-instance lock across the rename.
if (!app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'), 'MyCards'))
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.focus()
    }
  })
  app.whenReady().then(start)
  app.on('before-quit', clearCopy)
}
function clearCopy() {
  clearTimeout(timer)
  if (recent && clipboard.readText() === recent) clipboard.clear()
  recent = undefined
}
async function start() {
  const file = path.join(app.getPath('userData'), 'wallet.mycards')
  const handle = (name, fn) =>
    ipcMain.handle(name, (e, ...args) => {
      if (!win || e.sender !== win.webContents || e.senderFrame?.url !== pathToFileURL(home).href)
        throw Error('无效页面')
      return fn(...args)
    })
  async function load() {
    try {
      return await fs.readFile(file, 'utf8')
    } catch (e) {
      if (e.code === 'ENOENT') return null
      throw e
    }
  }
  handle('load', load)
  handle('save', async (data, expected) => {
    if (typeof data !== 'string' || data.length > 100 * 1024 * 1024 || !JSON.parse(data).box)
      throw Error('无效数据或文件过大')
    const current = await load()
    if ((current ? JSON.parse(current).iv : null) !== expected) throw Error('卡包已更改，请重新解锁')
    await fs.writeFile(file + '.tmp', data, { flush: true })
    await fs.rename(file + '.tmp', file)
  })
  handle('backup', async () => {
    const { filePath, canceled } = await dialog.showSaveDialog(win, {
      defaultPath: 'OneDeck-' + new Date().toISOString().slice(0, 10) + '.onedeck',
      filters: [{ name: '加密卡包', extensions: ['onedeck'] }],
    })
    if (canceled || !filePath) return false
    await fs.copyFile(file, filePath)
    return true
  })
  handle('copy', (value) => {
    if (typeof value !== 'string' || value.length > 1000) throw Error('无效内容')
    clipboard.writeText(value)
    recent = value
    clearTimeout(timer)
    timer = setTimeout(clearCopy, 30000)
  })
  handle('clear', clearCopy)
  session.defaultSession.setPermissionRequestHandler((_web, _permission, callback) => callback(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  // Only packaged resources and in-memory image previews belong to this session.
  const assets = pathToFileURL(path.dirname(home) + path.sep).href
  session.defaultSession.enableNetworkEmulation({ offline: true })
  session.defaultSession.webRequest.onBeforeRequest(({ url }, cb) => {
    const local = url.startsWith(assets) || url.startsWith('data:') || url.startsWith('blob:')
    cb({ cancel: !local })
  })
  win = new BrowserWindow({
    width: 1340,
    height: 920,
    minWidth: 840,
    minHeight: 650,
    show: false,
    backgroundColor: '#f6f8fc',
    icon: path.join(__dirname, '../dist/onedeck.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  })
  win.removeMenu()
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.once('ready-to-show', () => win.show())
  const lock = () => {
    clearCopy()
    if (win && !win.isDestroyed()) win.webContents.send('lock')
  }
  powerMonitor.on('lock-screen', lock)
  powerMonitor.on('suspend', lock)
  win.on('closed', () => {
    win = null
    app.quit()
  })
  await win.loadFile(home)
}
