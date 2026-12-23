import { BrowserWindow, screen } from 'electron'
import { join } from 'path'
import type { DisplayInfo, IdentifyPayload, OutputKey, StreamBgMode } from '../shared/types'
import { IPC_CHANNELS } from '../shared/types'
import { TOPBAR_HEIGHT } from '../shared/mediaConstants'

export class WindowManager {
  private controlWindow: BrowserWindow | null = null
  private outputWindows = new Map<OutputKey, BrowserWindow>()
  private outputClosedCallback: ((key: OutputKey) => void) | null = null
  private outputReadyCallback: ((key: OutputKey, win: BrowserWindow) => void) | null = null
  private isQuitting = false

  setQuitting(value: boolean): void {
    this.isQuitting = value
  }

  onOutputWindowClosed(cb: (key: OutputKey) => void): void {
    this.outputClosedCallback = cb
  }

  onOutputWindowReady(cb: (key: OutputKey, win: BrowserWindow) => void): void {
    this.outputReadyCallback = cb
  }

  getControlWindow(): BrowserWindow | null {
    return this.controlWindow && !this.controlWindow.isDestroyed() ? this.controlWindow : null
  }

  getAllWindows(): BrowserWindow[] {
    const wins: BrowserWindow[] = []
    if (this.controlWindow && !this.controlWindow.isDestroyed()) {
      wins.push(this.controlWindow)
    }
    for (const win of this.outputWindows.values()) {
      if (!win.isDestroyed()) wins.push(win)
    }
    return wins
  }

  getOutputWindow(key: OutputKey): BrowserWindow | null {
    const win = this.outputWindows.get(key)
    return win && !win.isDestroyed() ? win : null
  }

  getDisplays(): DisplayInfo[] {
    const primaryId = screen.getPrimaryDisplay().id
    return screen.getAllDisplays().map((d, idx) => ({
      id: d.id,
      label: d.label || `Display ${idx + 1}`,
      resolution: `${d.bounds.width}×${d.bounds.height}`,
      width: d.bounds.width,
      height: d.bounds.height,
      scaleFactor: d.scaleFactor,
      bounds: { ...d.bounds },
      isPrimary: d.id === primaryId
    }))
  }

  private getPreloadPath(): string {
    return join(__dirname, '../preload/index.js')
  }

  private loadRoute(win: BrowserWindow, hashRoute: string): void {
    const devServerUrl = process.env['ELECTRON_RENDERER_URL']
    if (devServerUrl) {
      const normalized = devServerUrl.endsWith('/') ? devServerUrl.slice(0, -1) : devServerUrl
      void win.loadURL(`${normalized}/#${hashRoute}`)
    } else {
      void win.loadFile(join(__dirname, '../renderer/index.html'), {
        hash: hashRoute
      })
    }
  }

  createControlWindow(): BrowserWindow {
    if (this.controlWindow && !this.controlWindow.isDestroyed()) {
      this.controlWindow.focus()
      return this.controlWindow
    }

    const isMac = process.platform === 'darwin'
    const windowOptions: Electron.BrowserWindowConstructorOptions = {
      width: 1440,
      height: 900,
      minWidth: 1120,
      minHeight: 680,
      title: 'Presenter Studio',
      backgroundColor: '#111113',
      titleBarStyle: 'hidden',
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: this.getPreloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true
      }
    }

    if (isMac) {
      windowOptions.trafficLightPosition = {
        x: 14,
        y: Math.round(TOPBAR_HEIGHT / 2 - 7)
      }
    } else {
      windowOptions.titleBarOverlay = {
        color: '#111113',
        symbolColor: '#E4E4E7',
        height: TOPBAR_HEIGHT
      }
    }

    const win = new BrowserWindow(windowOptions)

    this.controlWindow = win
    this.loadRoute(win, '/control')

    win.once('ready-to-show', () => {
      win.show()
    })

    win.on('closed', () => {
      this.controlWindow = null
      this.isQuitting = true
      this.closeAllOutputWindows()
    })

    return win
  }

  openOutputWindow(
    key: OutputKey,
    displayId: number | null,
    options: { alwaysOnTop: boolean; streamBgMode: StreamBgMode; hidden?: boolean }
  ): BrowserWindow {
    const existing = this.getOutputWindow(key)
    const isTransparent = key === 'stream' && options.streamBgMode === 'transparent'

    const allDisplays = screen.getAllDisplays()
    const primaryId = screen.getPrimaryDisplay().id
    const targetDisplay =
      displayId !== null ? allDisplays.find((d) => d.id === displayId) ?? null : null
    const useFullscreen = targetDisplay !== null && targetDisplay.id !== primaryId

    if (existing) {
      const currentTransparent = (existing as BrowserWindow & { __isTransparent?: boolean }).__isTransparent ?? false
      if (key !== 'stream' || currentTransparent === isTransparent) {
        this.applyWindowBounds(existing, key, targetDisplay, useFullscreen, options.alwaysOnTop)
        if (!options.hidden) {
          existing.show()
        }
        return existing
      }
      this.destroyOutputWindowSilently(key)
    }

    const defaultBounds = this.getDefaultWindowedBounds(key)
    const initialBounds = targetDisplay
      ? useFullscreen
        ? targetDisplay.bounds
        : {
            x: targetDisplay.bounds.x + 60,
            y: targetDisplay.bounds.y + 60,
            width: Math.min(defaultBounds.width, Math.max(640, targetDisplay.bounds.width - 120)),
            height: Math.min(defaultBounds.height, Math.max(360, targetDisplay.bounds.height - 120))
          }
      : defaultBounds

    const win = new BrowserWindow({
      x: initialBounds.x,
      y: initialBounds.y,
      width: initialBounds.width,
      height: initialBounds.height,
      title: `Presenter Studio — ${this.getOutputTitle(key)}`,
      frame: false,
      fullscreen: useFullscreen,
      resizable: !useFullscreen,
      movable: !useFullscreen,
      transparent: isTransparent,
      backgroundColor: isTransparent
        ? '#00000000'
        : key === 'stream' && options.streamBgMode === 'chroma'
          ? '#00FF00'
          : '#000000',
      alwaysOnTop: useFullscreen ? options.alwaysOnTop : false,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        preload: this.getPreloadPath(),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true
      }
    })

    ;(win as BrowserWindow & { __isTransparent?: boolean }).__isTransparent = isTransparent
    if (useFullscreen && options.alwaysOnTop) {
      win.setAlwaysOnTop(true, 'screen-saver')
    }

    this.outputWindows.set(key, win)
    this.loadRoute(win, `/output/${key}`)

    win.once('ready-to-show', () => {
      if (!win.isDestroyed()) {
        if (useFullscreen) {
          win.setFullScreen(true)
        }
        if (!options.hidden) {
          win.show()
        }
        this.outputReadyCallback?.(key, win)
      }
    })

    win.on('closed', () => {
      if (this.outputWindows.get(key) === win) {
        this.outputWindows.delete(key)
        if (!this.isQuitting) {
          this.outputClosedCallback?.(key)
        }
      }
    })

    return win
  }

  /**
   * Hides or shows an existing output window via win.hide()/win.show()
   * while preserving display assignment, fullscreen state, and bounds.
   */
  setOutputHidden(key: OutputKey | 'all', hidden: boolean): void {
    const keys: OutputKey[] = key === 'all' ? ['main', 'stream', 'stage'] : [key]
    for (const k of keys) {
      const win = this.getOutputWindow(k)
      if (!win) continue
      if (hidden) {
        win.hide()
      } else {
        win.showInactive()
      }
    }
  }

  private destroyOutputWindowSilently(key: OutputKey): void {
    const win = this.outputWindows.get(key)
    if (!win) return
    this.outputWindows.delete(key)
    if (!win.isDestroyed()) {
      win.removeAllListeners('closed')
      win.destroy()
    }
  }

  closeOutputWindow(key: OutputKey): void {
    const win = this.outputWindows.get(key)
    if (!win) return
    this.outputWindows.delete(key)
    if (!win.isDestroyed()) {
      win.removeAllListeners('closed')
      win.close()
    }
  }

  closeAllOutputWindows(): void {
    for (const key of Array.from(this.outputWindows.keys())) {
      this.destroyOutputWindowSilently(key)
    }
  }

  recreateStreamForTransparency(
    displayId: number | null,
    alwaysOnTop: boolean,
    streamBgMode: StreamBgMode,
    hidden = false
  ): void {
    const existing = this.getOutputWindow('stream')
    if (!existing) return
    const currentTransparent = (existing as BrowserWindow & { __isTransparent?: boolean }).__isTransparent ?? false
    const needsTransparent = streamBgMode === 'transparent'
    if (currentTransparent !== needsTransparent) {
      this.openOutputWindow('stream', displayId, { alwaysOnTop, streamBgMode, hidden })
    }
  }

  updateAlwaysOnTop(enabled: boolean): void {
    for (const win of this.outputWindows.values()) {
      if (!win.isDestroyed() && win.isFullScreen()) {
        win.setAlwaysOnTop(enabled, enabled ? 'screen-saver' : 'normal')
      }
    }
  }

  private applyWindowBounds(
    win: BrowserWindow,
    key: OutputKey,
    targetDisplay: Electron.Display | null,
    useFullscreen: boolean,
    alwaysOnTop: boolean
  ): void {
    if (useFullscreen && targetDisplay) {
      win.setResizable(false)
      win.setBounds(targetDisplay.bounds)
      win.setFullScreen(true)
      win.setAlwaysOnTop(alwaysOnTop, alwaysOnTop ? 'screen-saver' : 'normal')
    } else {
      if (win.isFullScreen()) {
        win.setFullScreen(false)
      }
      win.setAlwaysOnTop(false)
      win.setResizable(true)
      const defaults = this.getDefaultWindowedBounds(key)
      if (targetDisplay) {
        win.setBounds({
          x: targetDisplay.bounds.x + 60,
          y: targetDisplay.bounds.y + 60,
          width: defaults.width,
          height: defaults.height
        })
      } else {
        win.setBounds(defaults)
      }
    }
  }

  private getDefaultWindowedBounds(key: OutputKey): { x?: number; y?: number; width: number; height: number } {
    const primary = screen.getPrimaryDisplay().workArea
    if (key === 'stream') {
      return {
        x: primary.x + Math.max(20, Math.round((primary.width - 1280) / 2)),
        y: primary.y + Math.max(20, Math.round((primary.height - 720) / 2)),
        width: Math.min(1280, primary.width - 40),
        height: Math.min(720, primary.height - 40)
      }
    }
    const offset = key === 'stage' ? 60 : 20
    return {
      x: primary.x + offset,
      y: primary.y + offset,
      width: Math.min(960, primary.width - 80),
      height: Math.min(540, primary.height - 80)
    }
  }

  private getOutputTitle(key: OutputKey): string {
    switch (key) {
      case 'main':
        return 'Audience / Main'
      case 'stream':
        return 'Stream / Alt Output'
      case 'stage':
        return 'Stage Display'
    }
  }

  broadcast(channel: string, payload: unknown): void {
    for (const win of this.getAllWindows()) {
      try {
        win.webContents.send(channel, payload)
      } catch {
        // Ignore transient send errors on closing windows
      }
    }
  }

  broadcastIdentify(
    active: boolean,
    outputs: Record<OutputKey, { displayId: number | null }>
  ): void {
    const displays = this.getDisplays()
    for (const key of ['main', 'stream', 'stage'] as OutputKey[]) {
      const win = this.getOutputWindow(key)
      if (!win) continue
      const assignedId = outputs[key].displayId
      const display = assignedId !== null ? displays.find((d) => d.id === assignedId) : undefined
      const bounds = win.getBounds()
      const payload: IdentifyPayload = {
        active,
        outputKey: key,
        displayId: display?.id ?? null,
        label: display ? `${display.label}` : 'Windowed Preview',
        resolution: display ? display.resolution : `${bounds.width}×${bounds.height}`
      }
      win.webContents.send(IPC_CHANNELS.IDENTIFY_TOGGLE, payload)
    }
  }

  handleControlWindowAction(action: 'minimize' | 'maximize' | 'close'): void {
    const win = this.getControlWindow()
    if (!win) return
    switch (action) {
      case 'minimize':
        win.minimize()
        break
      case 'maximize':
        if (win.isMaximized()) win.unmaximize()
        else win.maximize()
        break
      case 'close':
        win.close()
        break
    }
  }
}
