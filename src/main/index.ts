import { app, BrowserWindow, protocol, screen } from 'electron'
import { registerMediaProtocolHandler } from './mediaService'
import { registerSlideAssetProtocolHandler } from './presentationService'
import { WindowManager } from './windowManager'
import { initializeStateAndIpc, notifyDisplaysChanged } from './ipcHandlers'

// Allow unmuted video audio playback in output windows triggered from #/control
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

// Must be called EXACTLY ONCE before app 'ready' event
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'media',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true
    }
  },
  {
    scheme: 'slide-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true
    }
  }
])

const windowManager = new WindowManager()

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const ctrl = windowManager.getControlWindow()
    if (ctrl) {
      if (ctrl.isMinimized()) ctrl.restore()
      ctrl.focus()
    }
  })

  app.whenReady().then(() => {
    registerMediaProtocolHandler()
    registerSlideAssetProtocolHandler()
    initializeStateAndIpc(windowManager)
    windowManager.createControlWindow()

    const handleDisplayChange = (): void => {
      notifyDisplaysChanged(windowManager)
    }

    screen.on('display-added', handleDisplayChange)
    screen.on('display-removed', handleDisplayChange)
    screen.on('display-metrics-changed', handleDisplayChange)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        windowManager.createControlWindow()
      }
    })
  })

  app.on('before-quit', () => {
    windowManager.setQuitting(true)
    windowManager.closeAllOutputWindows()
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
