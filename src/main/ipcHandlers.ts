import { ipcMain } from 'electron'
import type {
  AppState,
  ClearTarget,
  MediaAsset,
  OutputKey,
  ServicePlan,
  StepDirection,
  StreamBgMode,
  StreamStyle,
  WorkspaceMode
} from '../shared/types'
import { IPC_CHANNELS } from '../shared/types'
import { createInitialAppState, deriveNextSlideLines } from '../shared/defaultData'
import {
  loadDisplayConfigSync,
  loadMediaLibrarySync,
  loadServicePlansSync,
  saveDisplayConfig,
  saveMediaLibrary,
  saveServicePlans
} from './store'
import { hydrateMediaAllowlist, importMediaFilesDialog } from './mediaService'
import type { WindowManager } from './windowManager'

let state: AppState
let identifyTimer: NodeJS.Timeout | null = null

export function initializeStateAndIpc(windowManager: WindowManager): void {
  const servicePlans = loadServicePlansSync()
  const mediaLibrary = loadMediaLibrarySync()
  hydrateMediaAllowlist(mediaLibrary)
  const displays = windowManager.getDisplays()
  const displayConfig = loadDisplayConfigSync()

  state = createInitialAppState(servicePlans, mediaLibrary, displays)
  state.alwaysOnTop = displayConfig.alwaysOnTop

  // Restore saved display IDs if still valid; keep windows closed at launch unless enabled later
  for (const key of ['main', 'stream', 'stage'] as OutputKey[]) {
    const savedId = displayConfig.outputs[key].displayId
    const stillConnected = savedId !== null && displays.some((d) => d.id === savedId)
    state.outputs[key].displayId = stillConnected ? savedId : null
    state.outputs[key].enabled = false
  }

  const broadcastState = (): void => {
    windowManager.broadcast(IPC_CHANNELS.STATE_UPDATED, state)
  }

  const persistDisplayConfig = (): void => {
    void saveDisplayConfig({
      outputs: {
        main: { displayId: state.outputs.main.displayId, enabled: state.outputs.main.enabled },
        stream: { displayId: state.outputs.stream.displayId, enabled: state.outputs.stream.enabled },
        stage: { displayId: state.outputs.stage.displayId, enabled: state.outputs.stage.enabled }
      },
      alwaysOnTop: state.alwaysOnTop
    })
  }

  const bumpRevision = (): void => {
    state.liveState = {
      ...state.liveState,
      revision: state.liveState.revision + 1
    }
  }

  windowManager.onOutputWindowClosed((key) => {
    if (state.outputs[key].enabled) {
      state.outputs[key] = { ...state.outputs[key], enabled: false }
      persistDisplayConfig()
      broadcastState()
    }
  })

  windowManager.onOutputWindowReady((_key, win) => {
    win.webContents.send(IPC_CHANNELS.STATE_UPDATED, state)
  })

  // --- Queries ---
  ipcMain.handle(IPC_CHANNELS.GET_INITIAL_STATE, () => {
    state.displays = windowManager.getDisplays()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.GET_DISPLAYS, () => {
    state.displays = windowManager.getDisplays()
    return state.displays
  })

  ipcMain.handle(IPC_CHANNELS.LOAD_SERVICE_PLANS, () => {
    return state.servicePlans
  })

  ipcMain.handle(IPC_CHANNELS.IMPORT_MEDIA_FILES, async () => {
    const imported = await importMediaFilesDialog(windowManager.getControlWindow())
    if (imported.length > 0) {
      state.mediaLibrary = [...state.mediaLibrary, ...imported]
      await saveMediaLibrary(state.mediaLibrary)
      broadcastState()
    }
    return imported
  })

  // --- Commands ---
  ipcMain.handle(IPC_CHANNELS.SET_ACTIVE_PLAN, (_event, planId: string) => {
    const plan = state.servicePlans.find((p) => p.id === planId)
    if (plan) {
      state.activePlanId = plan.id
      state.activeItemId = plan.items[0]?.id ?? state.activeItemId
      broadcastState()
    }
    return state
  })

  ipcMain.handle(IPC_CHANNELS.SET_ACTIVE_ITEM, (_event, itemId: string) => {
    const plan = state.servicePlans.find((p) => p.id === state.activePlanId)
    if (plan && plan.items.some((i) => i.id === itemId)) {
      state.activeItemId = itemId
      broadcastState()
    }
    return state
  })

  ipcMain.handle(IPC_CHANNELS.SET_ACTIVE_MODE, (_event, mode: WorkspaceMode) => {
    state.activeMode = mode
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.TRIGGER_MEDIA_LAYER, (_event, mediaItem: MediaAsset) => {
    state.liveState = {
      ...state.liveState,
      backgroundLayer: {
        mediaId: mediaItem.id,
        type: mediaItem.type,
        src: mediaItem.src,
        preset: mediaItem.preset,
        loop: mediaItem.loop,
        muted: mediaItem.muted,
        label: mediaItem.name
      },
      clearFlags: {
        ...state.liveState.clearFlags,
        mediaCleared: false
      }
    }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(
    IPC_CHANNELS.TRIGGER_LYRIC_SLIDE,
    (_event, itemId: string, slideId: string) => {
      const plan = state.servicePlans.find((p) => p.id === state.activePlanId)
      const item = plan?.items.find((i) => i.id === itemId)
      if (!item) return state

      let foundSlide: { lines: string[]; kind: string; groupLabel: string; groupColor: string } | null = null
      for (const group of item.groups) {
        const slide = group.slides.find((s) => s.id === slideId)
        if (slide) {
          foundSlide = {
            lines: slide.lines,
            kind: slide.kind,
            groupLabel: group.label,
            groupColor: group.color
          }
          break
        }
      }
      if (!foundSlide) return state

      if (foundSlide.kind === 'blank' || foundSlide.lines.length === 0) {
        state.liveState = {
          ...state.liveState,
          lyricLayer: { itemId: null, slideId: null, lines: [] },
          nextSlideLines: deriveNextSlideLines(state.servicePlans, state.activePlanId, itemId, slideId),
          clearFlags: {
            ...state.liveState.clearFlags,
            slideCleared: true
          }
        }
      } else {
        state.liveState = {
          ...state.liveState,
          lyricLayer: {
            itemId,
            slideId,
            lines: [...foundSlide.lines],
            groupLabel: foundSlide.groupLabel,
            groupColor: foundSlide.groupColor
          },
          nextSlideLines: deriveNextSlideLines(state.servicePlans, state.activePlanId, itemId, slideId),
          clearFlags: {
            ...state.liveState.clearFlags,
            slideCleared: false
          }
        }
      }
      bumpRevision()
      broadcastState()
      return state
    }
  )

  ipcMain.handle(IPC_CHANNELS.CLEAR_LAYER, (_event, target: ClearTarget) => {
    const ls = state.liveState
    if (target === 'all') {
      state.liveState = {
        ...ls,
        backgroundLayer: {
          mediaId: null,
          type: 'gradient',
          src: '',
          loop: false,
          muted: true,
          label: 'Cleared'
        },
        lyricLayer: {
          itemId: null,
          slideId: null,
          lines: []
        },
        nextSlideLines: [],
        propsVisible: false,
        clearFlags: {
          mediaCleared: true,
          slideCleared: true,
          audioCleared: true
        }
      }
    } else if (target === 'slide') {
      state.liveState = {
        ...ls,
        lyricLayer: { itemId: null, slideId: null, lines: [] },
        clearFlags: { ...ls.clearFlags, slideCleared: true }
      }
    } else if (target === 'media') {
      state.liveState = {
        ...ls,
        backgroundLayer: {
          mediaId: null,
          type: 'gradient',
          src: '',
          loop: false,
          muted: true,
          label: 'Cleared'
        },
        clearFlags: { ...ls.clearFlags, mediaCleared: true }
      }
    } else if (target === 'audio') {
      state.liveState = {
        ...ls,
        backgroundLayer: { ...ls.backgroundLayer, muted: true },
        clearFlags: { ...ls.clearFlags, audioCleared: true }
      }
    }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.STEP_SLIDE, (_event, direction: StepDirection) => {
    const plan = state.servicePlans.find((p) => p.id === state.activePlanId)
    const activeItemId = state.liveState.lyricLayer.itemId ?? state.activeItemId
    const item = plan?.items.find((i) => i.id === activeItemId)
    if (!item) return state

    const lyricSlides = item.groups.flatMap((g) =>
      g.slides
        .filter((s) => s.kind === 'lyric' && s.lines.length > 0)
        .map((s) => ({ slide: s, group: g }))
    )
    if (lyricSlides.length === 0) return state

    const currentIndex = lyricSlides.findIndex(
      (entry) => entry.slide.id === state.liveState.lyricLayer.slideId
    )
    let nextIndex: number
    if (currentIndex === -1) {
      nextIndex = direction === 'next' ? 0 : lyricSlides.length - 1
    } else {
      nextIndex =
        direction === 'next'
          ? Math.min(lyricSlides.length - 1, currentIndex + 1)
          : Math.max(0, currentIndex - 1)
    }

    const chosen = lyricSlides[nextIndex]
    state.liveState = {
      ...state.liveState,
      lyricLayer: {
        itemId: item.id,
        slideId: chosen.slide.id,
        lines: [...chosen.slide.lines],
        groupLabel: chosen.group.label,
        groupColor: chosen.group.color
      },
      nextSlideLines: deriveNextSlideLines(
        state.servicePlans,
        state.activePlanId,
        item.id,
        chosen.slide.id
      ),
      clearFlags: {
        ...state.liveState.clearFlags,
        slideCleared: false
      }
    }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.SET_STREAM_STYLE, (_event, style: StreamStyle) => {
    state.liveState = { ...state.liveState, streamStyle: style }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.SET_STREAM_BG_MODE, (_event, mode: StreamBgMode) => {
    const prevMode = state.liveState.streamBgMode
    state.liveState = { ...state.liveState, streamBgMode: mode }
    bumpRevision()
    if (
      state.outputs.stream.enabled &&
      (prevMode === 'transparent') !== (mode === 'transparent')
    ) {
      windowManager.recreateStreamForTransparency(
        state.outputs.stream.displayId,
        state.alwaysOnTop,
        mode
      )
    }
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.TOGGLE_OUTPUT_FREEZE, (_event, outputKey: OutputKey) => {
    state.outputs[outputKey] = {
      ...state.outputs[outputKey],
      frozen: !state.outputs[outputKey].frozen
    }
    broadcastState()
    return state
  })

  ipcMain.handle(
    IPC_CHANNELS.SET_OUTPUT_ENABLED,
    (_event, outputKey: OutputKey, enabled: boolean) => {
      state.outputs[outputKey] = { ...state.outputs[outputKey], enabled }
      if (enabled) {
        windowManager.openOutputWindow(outputKey, state.outputs[outputKey].displayId, {
          alwaysOnTop: state.alwaysOnTop,
          streamBgMode: state.liveState.streamBgMode
        })
      } else {
        windowManager.closeOutputWindow(outputKey)
      }
      persistDisplayConfig()
      broadcastState()
      return state
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.ASSIGN_OUTPUT_DISPLAY,
    (_event, outputKey: OutputKey, displayId: number | null) => {
      state.outputs[outputKey] = { ...state.outputs[outputKey], displayId }
      if (state.outputs[outputKey].enabled) {
        windowManager.openOutputWindow(outputKey, displayId, {
          alwaysOnTop: state.alwaysOnTop,
          streamBgMode: state.liveState.streamBgMode
        })
      }
      persistDisplayConfig()
      broadcastState()
      return state
    }
  )

  ipcMain.handle(IPC_CHANNELS.SET_ALWAYS_ON_TOP, (_event, enabled: boolean) => {
    state.alwaysOnTop = enabled
    windowManager.updateAlwaysOnTop(enabled)
    persistDisplayConfig()
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.IDENTIFY_DISPLAYS, () => {
    if (identifyTimer) clearTimeout(identifyTimer)
    for (const key of ['main', 'stream', 'stage'] as OutputKey[]) {
      state.outputs[key] = { ...state.outputs[key], identifyActive: true }
    }
    windowManager.broadcastIdentify(true, state.outputs)
    broadcastState()

    identifyTimer = setTimeout(() => {
      for (const key of ['main', 'stream', 'stage'] as OutputKey[]) {
        state.outputs[key] = { ...state.outputs[key], identifyActive: false }
      }
      windowManager.broadcastIdentify(false, state.outputs)
      broadcastState()
      identifyTimer = null
    }, 3500)
  })

  ipcMain.handle(IPC_CHANNELS.SAVE_SERVICE_PLANS, async (_event, plans: ServicePlan[]) => {
    state.servicePlans = plans
    // Recompute next slide lines in case the active slide or neighbor was edited
    state.liveState = {
      ...state.liveState,
      nextSlideLines: deriveNextSlideLines(
        state.servicePlans,
        state.activePlanId,
        state.liveState.lyricLayer.itemId,
        state.liveState.lyricLayer.slideId
      )
    }
    await saveServicePlans(plans)
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.SET_STAGE_MESSAGE, (_event, message: string | null) => {
    const trimmed = message && message.trim().length > 0 ? message.trim() : null
    state.liveState = { ...state.liveState, stageMessage: trimmed }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.TOGGLE_PROPS, () => {
    state.liveState = { ...state.liveState, propsVisible: !state.liveState.propsVisible }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.on(IPC_CHANNELS.WINDOW_CONTROL, (_event, action: 'minimize' | 'maximize' | 'close') => {
    windowManager.handleControlWindowAction(action)
  })
}

export function notifyDisplaysChanged(windowManager: WindowManager): void {
  const displays = windowManager.getDisplays()
  state.displays = displays
  // Reset any assigned displayId that was unplugged
  let changed = false
  for (const key of ['main', 'stream', 'stage'] as OutputKey[]) {
    const assigned = state.outputs[key].displayId
    if (assigned !== null && !displays.some((d) => d.id === assigned)) {
      state.outputs[key] = { ...state.outputs[key], displayId: null }
      changed = true
    }
  }
  windowManager.broadcast(IPC_CHANNELS.DISPLAYS_CHANGED, displays)
  if (changed) {
    windowManager.broadcast(IPC_CHANNELS.STATE_UPDATED, state)
  }
}
