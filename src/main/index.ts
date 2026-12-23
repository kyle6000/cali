import { app, BrowserWindow, screen } from 'electron'
import { registerMediaProtocolHandler, registerMediaSchemePrivileged } from './mediaService'
import { WindowManager } from './windowManager'
import { initializeStateAndIpc, notifyDisplaysChanged } from './ipcHandlers'

// Must be called before app 'ready' event
registerMediaSchemePrivileged()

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
