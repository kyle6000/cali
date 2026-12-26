import { app, clipboard, dialog, ipcMain, session } from 'electron'
import { existsSync, readFileSync } from 'fs'
import { join } from 'path'
import { randomUUID } from 'crypto'
import type {
  AppState,
  BackupPreviewResult,
  BibleConfig,
  BibleInsertPayload,
  BibleInsertResult,
  ClearTarget,
  ExportBackupResult,
  GlobalTransitionConfig,
  ImportBackupParams,
  ImportBackupResult,
  ImportPresentationParams,
  ImportPresentationResult,
  MediaAsset,
  OutputKey,
  PresenterBackupFile,
  ReplaceSlideImageParams,
  ReplaceSlideImageResult,
  ServiceItem,
  ServicePlan,
  Slide,
  StepDirection,
  StreamBgMode,
  StreamStyle,
  TranscodeMediaResult,
  VideoAudioState,
  WorkspaceMode
} from '../shared/types'
import { DEFAULT_SLIDE_STYLE, IPC_CHANNELS } from '../shared/types'
import {
  DEFAULT_BIBLE_CONFIG,
  DEFAULT_MEDIA_LIBRARY,
  GROUP_COLORS,
  computeNextSlidePreview,
  createEmptyLiveState,
  createInitialAppState,
  isPresentableSlide,
  normalizeServicePlan,
  normalizeSlideStyle
} from '../shared/defaultData'
import {
  DEFAULT_GLOBAL_TRANSITIONS,
  clampTransitionConfig,
  resolveEffectiveTransition
} from '../shared/transitions'
import {
  loadBibleConfigSync,
  loadDisplayConfigSync,
  loadHiddenPresetIdsSync,
  loadMediaLibrarySync,
  loadServicePlansSync,
  loadTransitionConfigSync,
  saveBibleConfig,
  saveDisplayConfig,
  saveHiddenPresetIds,
  saveMediaLibrary,
  saveServicePlans,
  saveTransitionConfig,
  wipeAllPersistedFilesSync,
  writeFileAtomicAbs
} from './store'
import {
  deleteTranscodedCacheFile,
  hydrateMediaAllowlist,
  importMediaFilesDialog,
  isLocalMediaFilePresent,
  transcodeMediaAsset,
  unregisterMediaId
} from './mediaService'
import {
  clearBibleCache,
  deleteImportedBibleTranslation,
  discoverBibleTranslations,
  getBibleChapter,
  importBibleTranslationDialog,
  lookupBibleQuery,
  splitVersesIntoSlides
} from './bibleService'
import {
  cancelPresentationImport,
  cleanupUnusedSlideAssets,
  convertPresentationFile,
  detectPresentationEngine,
  importSlideImages,
  isSlideAssetPresent
} from './presentationService'
import type { WindowManager } from './windowManager'

let state: AppState
let identifyTimer: NodeJS.Timeout | null = null
let bgTriggerSeq = 0
let lyricTriggerSeq = 0

function recomputeNextPreview(): void {
  const ls = state.liveState
  if (ls.lyricLayer.tempSlides && ls.lyricLayer.tempSlides.length > 0) {
    const idx = ls.lyricLayer.tempIndex ?? 0
    if (idx + 1 < ls.lyricLayer.tempSlides.length) {
      const next = ls.lyricLayer.tempSlides[idx + 1]
      state.liveState = {
        ...ls,
        nextSlideLines: [...next.lines],
        nextSlidePreview: {
          itemId: null,
          slideId: null,
          lines: [...next.lines],
          groupLabel: 'SCRIPTURE',
          groupColor: GROUP_COLORS.scripture,
          slideIndex: idx + 2,
          style: { ...DEFAULT_SLIDE_STYLE },
          isEndOfItem: false
        }
      }
    } else {
      state.liveState = {
        ...ls,
        nextSlideLines: [],
        nextSlidePreview: {
          itemId: null,
          slideId: null,
          lines: [],
          style: { ...DEFAULT_SLIDE_STYLE },
          isEndOfItem: true
        }
      }
    }
    return
  }

  const preview = computeNextSlidePreview(
    state.servicePlans,
    state.activePlanId,
    ls.lyricLayer.itemId,
    ls.lyricLayer.slideId,
    {
      mediaLibrary: state.mediaLibrary,
      currentBackgroundLayer: ls.clearFlags.mediaCleared ? null : ls.backgroundLayer
    }
  )
  state.liveState = {
    ...ls,
    nextSlidePreview: preview,
    nextSlideLines: preview && !preview.isEndOfItem ? [...preview.lines] : []
  }
}

/**
 * Atomically updates BOTH lyricLayer (including imageData) AND backgroundLayer
 * in a single memory mutation + single presenter:state-updated broadcast.
 * Deduplicates matching active mediaIds so videos/GIFs never restart or flicker.
 */
function applySlideLiveState(
  item: ServiceItem,
  groupLabel: string,
  groupColor: string,
  slide: Slide
): void {
  lyricTriggerSeq += 1
  const effectiveSlideTx = resolveEffectiveTransition(
    slide.transition,
    state.liveState.transitionConfig.slide
  )

  const ls = state.liveState
  let nextBgLayer = ls.backgroundLayer
  let nextMediaCleared = ls.clearFlags.mediaCleared

  const bgCfg = slide.background
  if (bgCfg?.action === 'set' && bgCfg.mediaId) {
    const dimOpacity =
      typeof bgCfg.dimOpacity === 'number' ? Math.max(0, Math.min(85, Math.round(bgCfg.dimOpacity))) : 25
    const asset = state.mediaLibrary.find((m) => m.id === bgCfg.mediaId)
    if (asset && !asset.missing) {
      if (!nextMediaCleared && ls.backgroundLayer.mediaId === asset.id) {
        // Same-media deduplication: keep running smoothly without incrementing triggerId!
        if (ls.backgroundLayer.dimOpacity !== dimOpacity) {
          nextBgLayer = { ...ls.backgroundLayer, dimOpacity }
        }
      } else {
        bgTriggerSeq += 1
        nextBgLayer = {
          mediaId: asset.id,
          type: asset.type,
          src: asset.src,
          preset: asset.preset,
          loop: asset.loop,
          muted: Boolean(asset.audioMuted),
          label: asset.name,
          dimOpacity,
          triggerId: bgTriggerSeq,
          transition: bgCfg.instantSwitch
            ? { effect: 'cut', durationMs: 0, easing: 'linear', delayMs: 0 }
            : resolveEffectiveTransition(undefined, state.liveState.transitionConfig.media)
        }
        nextMediaCleared = false
      }
    }
  } else if (bgCfg?.action === 'clear') {
    bgTriggerSeq += 1
    nextBgLayer = {
      mediaId: null,
      type: 'gradient',
      src: '',
      loop: false,
      muted: true,
      label: 'Cleared',
      dimOpacity: 0,
      triggerId: bgTriggerSeq,
      transition: bgCfg.instantSwitch
        ? { effect: 'cut', durationMs: 0, easing: 'linear', delayMs: 0 }
        : resolveEffectiveTransition(undefined, state.liveState.transitionConfig.media)
    }
    nextMediaCleared = true
  } else if (bgCfg?.action === 'inherit' && typeof bgCfg.dimOpacity === 'number') {
    nextBgLayer = {
      ...ls.backgroundLayer,
      dimOpacity: Math.max(0, Math.min(85, Math.round(bgCfg.dimOpacity)))
    }
  }

  const isBlank =
    slide.kind === 'blank' || (slide.kind === 'lyric' && slide.lines.every((l) => !l.trim()))

  if (isBlank) {
    state.liveState = {
      ...ls,
      backgroundLayer: nextBgLayer,
      lyricLayer: {
        itemId: null,
        slideId: null,
        lines: [],
        imageData: null,
        style: { ...DEFAULT_SLIDE_STYLE },
        triggerId: lyricTriggerSeq,
        transition: effectiveSlideTx,
        tempSlides: undefined,
        tempIndex: undefined
      },
      clearFlags: {
        ...ls.clearFlags,
        slideCleared: true,
        mediaCleared: nextMediaCleared
      }
    }
  } else {
    state.liveState = {
      ...ls,
      backgroundLayer: nextBgLayer,
      lyricLayer: {
        itemId: item.id,
        slideId: slide.id,
        lines: [...slide.lines],
        imageData: slide.kind === 'image' ? slide.imageData ?? null : null,
        groupLabel,
        groupColor,
        style: normalizeSlideStyle(slide.style),
        triggerId: lyricTriggerSeq,
        transition: effectiveSlideTx,
        referenceLabel: slide.referenceLabel,
        tempSlides: undefined,
        tempIndex: undefined
      },
      clearFlags: {
        ...ls.clearFlags,
        slideCleared: false,
        mediaCleared: nextMediaCleared
      }
    }
  }
}

function findSlideInPlans(
  plans: ServicePlan[],
  planId: string | null,
  itemId: string,
  slideId: string
): {
  plan: ServicePlan
  item: ServiceItem
  groupLabel: string
  groupColor: string
  slide: ServiceItem['groups'][number]['slides'][number]
} | null {
  const plan = plans.find((p) => p.id === planId)
  const item = plan?.items.find((i) => i.id === itemId)
  if (!plan || !item) return null
  for (const group of item.groups) {
    const slide = group.slides.find((s) => s.id === slideId)
    if (slide) {
      return { plan, item, groupLabel: group.label, groupColor: group.color, slide }
    }
  }
  return null
}

function validateAndParseBackupFile(filePath: string): {
  ok: boolean
  bundle?: PresenterBackupFile
  error?: string
} {
  try {
    if (!existsSync(filePath)) {
      return { ok: false, error: 'Selected backup file does not exist.' }
    }
    const raw = readFileSync(filePath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<PresenterBackupFile>
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Backup file is not a valid JSON object.' }
    }
    if (parsed.schemaVersion !== 1 || !parsed.data || typeof parsed.data !== 'object') {
      return { ok: false, error: 'Unsupported backup schema version or missing data envelope.' }
    }
    if (!Array.isArray(parsed.data.servicePlans) || !Array.isArray(parsed.data.mediaLibrary)) {
      return { ok: false, error: 'Backup is missing required servicePlans or mediaLibrary arrays.' }
    }
    const normalizedPlans = parsed.data.servicePlans
      .filter((p): p is ServicePlan => Boolean(p && typeof p === 'object' && 'id' in p))
      .map((p) => normalizeServicePlan(p))

    return {
      ok: true,
      bundle: {
        app: 'cali',
        schemaVersion: 1,
        appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : '1.0.0',
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        data: {
          servicePlans: normalizedPlans,
          mediaLibrary: parsed.data.mediaLibrary.filter(
            (m): m is MediaAsset => Boolean(m && typeof m === 'object' && 'id' in m && 'src' in m)
          ),
          hiddenPresetIds: Array.isArray(parsed.data.hiddenPresetIds)
            ? parsed.data.hiddenPresetIds.filter((id): id is string => typeof id === 'string')
            : undefined,
          transitionConfig: parsed.data.transitionConfig
            ? {
                slide: clampTransitionConfig(parsed.data.transitionConfig.slide, DEFAULT_GLOBAL_TRANSITIONS.slide),
                media: clampTransitionConfig(parsed.data.transitionConfig.media, DEFAULT_GLOBAL_TRANSITIONS.media)
              }
            : undefined,
          bibleConfig: parsed.data.bibleConfig,
          displayConfig: parsed.data.displayConfig
        }
      }
    }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse backup JSON.'
    }
  }
}

export function initializeStateAndIpc(windowManager: WindowManager): void {
  const servicePlans = loadServicePlansSync()
  const hiddenPresetIds = loadHiddenPresetIdsSync()
  const mediaLibrary = loadMediaLibrarySync(hiddenPresetIds)
  hydrateMediaAllowlist(mediaLibrary)
  const transitionConfig = loadTransitionConfigSync()
  const bibleTranslations = discoverBibleTranslations()
  const loadedBibleConfig = loadBibleConfigSync()
  // Ensure activeTranslationId still exists
  const activeTransValid =
    loadedBibleConfig.activeTranslationId &&
    bibleTranslations.some((t) => t.id === loadedBibleConfig.activeTranslationId)
  const bibleConfig: BibleConfig = {
    ...loadedBibleConfig,
    activeTranslationId: activeTransValid
      ? loadedBibleConfig.activeTranslationId
      : bibleTranslations[0]?.id ?? null,
    compareTranslationId:
      loadedBibleConfig.compareTranslationId &&
      bibleTranslations.some((t) => t.id === loadedBibleConfig.compareTranslationId)
        ? loadedBibleConfig.compareTranslationId
        : null
  }
  const displays = windowManager.getDisplays()
  const displayConfig = loadDisplayConfigSync()

  state = createInitialAppState(servicePlans, mediaLibrary, displays, {
    hiddenPresetIds,
    transitionConfig,
    bibleConfig,
    bibleTranslations,
    platform: process.platform
  })
  state.alwaysOnTop = displayConfig.alwaysOnTop

  // Restore saved display IDs if still connected; keep output windows closed on launch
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
      state.outputs[key] = { ...state.outputs[key], enabled: false, hidden: false }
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
    state.platform = process.platform
    return state
  })

  ipcMain.handle(IPC_CHANNELS.GET_DISPLAYS, () => {
    state.displays = windowManager.getDisplays()
    return state.displays
  })

  ipcMain.handle(IPC_CHANNELS.LOAD_SERVICE_PLANS, () => {
    return state.servicePlans
  })

  // --- Media ---
  ipcMain.handle(IPC_CHANNELS.IMPORT_MEDIA_FILES, async () => {
    const result = await importMediaFilesDialog(windowManager.getControlWindow())
    if (result.imported.length > 0) {
      state.mediaLibrary = [...state.mediaLibrary, ...result.imported]
      await saveMediaLibrary(state.mediaLibrary)
      broadcastState()
    }
    return result
  })

  ipcMain.handle(IPC_CHANNELS.DELETE_MEDIA, async (_event, mediaId: string) => {
    const target = state.mediaLibrary.find((m) => m.id === mediaId)
    if (!target) {
      return { ok: false, state, unlinkedCount: 0 }
    }

    const isPreset = DEFAULT_MEDIA_LIBRARY.some((p) => p.id === mediaId)
    if (isPreset) {
      if (!state.hiddenPresetIds.includes(mediaId)) {
        state.hiddenPresetIds = [...state.hiddenPresetIds, mediaId]
        await saveHiddenPresetIds(state.hiddenPresetIds)
      }
    } else {
      // Never unlink user's original source file from disk — remove only our cached transcode!
      unregisterMediaId(mediaId)
      deleteTranscodedCacheFile(mediaId)
    }

    state.mediaLibrary = state.mediaLibrary.filter((m) => m.id !== mediaId)
    await saveMediaLibrary(state.mediaLibrary)

    // Unlink any slide cues AND per-slide background attachments referencing deleted media
    let unlinkedCount = 0
    const nextPlans = state.servicePlans.map((plan) => ({
      ...plan,
      items: plan.items.map((item) => ({
        ...item,
        groups: item.groups.map((group) => ({
          ...group,
          slides: group.slides.map((slide) => {
            if (slide.kind === 'media' && slide.mediaId === mediaId) {
              unlinkedCount += 1
              return { ...slide, mediaId: undefined, label: 'Unassigned Media' }
            }
            if (slide.background?.mediaId === mediaId) {
              unlinkedCount += 1
              return {
                ...slide,
                background: {
                  ...slide.background,
                  action: 'inherit' as const,
                  mediaId: null
                }
              }
            }
            return slide
          })
        }))
      }))
    }))
    if (unlinkedCount > 0) {
      state.servicePlans = nextPlans
      await saveServicePlans(nextPlans)
    }

    // Clear live background layer if it was using deleted media
    if (state.liveState.backgroundLayer.mediaId === mediaId) {
      bgTriggerSeq += 1
      state.liveState = {
        ...state.liveState,
        backgroundLayer: {
          mediaId: null,
          type: 'gradient',
          src: '',
          loop: false,
          muted: true,
          label: 'Cleared',
          triggerId: bgTriggerSeq,
          transition: { ...state.liveState.transitionConfig.media }
        },
        clearFlags: { ...state.liveState.clearFlags, mediaCleared: true }
      }
      bumpRevision()
    }

    recomputeNextPreview()
    broadcastState()
    return { ok: true, state, unlinkedCount }
  })

  ipcMain.handle(IPC_CHANNELS.RESTORE_DEFAULT_PRESETS, async () => {
    state.hiddenPresetIds = []
    await saveHiddenPresetIds([])
    const presetIds = new Set(DEFAULT_MEDIA_LIBRARY.map((p) => p.id))
    const userAssets = state.mediaLibrary.filter((m) => !presetIds.has(m.id))
    state.mediaLibrary = [...structuredClone(DEFAULT_MEDIA_LIBRARY), ...userAssets]
    await saveMediaLibrary(state.mediaLibrary)
    broadcastState()
    return state
  })

  // --- Slide Images & PowerPoint Import ---
  ipcMain.handle(IPC_CHANNELS.DETECT_PRESENTATION_ENGINE, async () => {
    return detectPresentationEngine()
  })

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_SLIDE_IMAGES,
    async (_event, params?: { filePaths?: string[] }) => {
      return importSlideImages(windowManager.getControlWindow(), params?.filePaths)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.REPLACE_SLIDE_IMAGE,
    async (_event, params: ReplaceSlideImageParams): Promise<ReplaceSlideImageResult> => {
      const importRes = await importSlideImages(
        windowManager.getControlWindow(),
        params.filePath ? [params.filePath] : undefined
      )
      if (importRes.canceled) {
        return { ok: true, canceled: true }
      }
      const nextAsset = importRes.assets[0]
      if (!nextAsset) {
        return {
          ok: false,
          error:
            importRes.rejectedFiles.length > 0
              ? `Unsupported image file: ${importRes.rejectedFiles.join(', ')}`
              : 'No image selected.'
        }
      }

      const nextPlans = state.servicePlans.map((plan) => {
        if (plan.id !== state.activePlanId) return plan
        return {
          ...plan,
          items: plan.items.map((item) => {
            if (item.id !== params.itemId) return item
            return {
              ...item,
              groups: item.groups.map((group) => {
                if (group.id !== params.sectionId) return group
                return {
                  ...group,
                  slides: group.slides.map((slide) => {
                    if (slide.id !== params.slideId) return slide
                    const prev = slide.imageData
                    return {
                      ...slide,
                      kind: 'image' as const,
                      imageData: {
                        ...nextAsset,
                        fit: prev?.fit ?? nextAsset.fit,
                        bgColor: prev?.bgColor ?? nextAsset.bgColor,
                        speakerNotes: prev?.speakerNotes
                      }
                    }
                  })
                }
              })
            }
          })
        }
      })

      state.servicePlans = nextPlans
      if (
        state.liveState.lyricLayer.itemId === params.itemId &&
        state.liveState.lyricLayer.slideId === params.slideId
      ) {
        const updated = findSlideInPlans(nextPlans, state.activePlanId, params.itemId, params.slideId)
        if (updated) {
          applySlideLiveState(updated.item, updated.groupLabel, updated.groupColor, updated.slide)
        }
      }
      recomputeNextPreview()
      await saveServicePlans(nextPlans)
      cleanupUnusedSlideAssets(nextPlans, state.liveState.lyricLayer.imageData?.relativePath)
      broadcastState()
      return { ok: true, state, asset: nextAsset, warnings: importRes.warnings }
    }
  )

  ipcMain.handle(IPC_CHANNELS.CANCEL_PRESENTATION_IMPORT, () => {
    cancelPresentationImport()
    return { ok: true }
  })

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_PRESENTATION,
    async (_event, params: ImportPresentationParams): Promise<ImportPresentationResult> => {
      let filePath = params.filePath
      if (!filePath) {
        const parent = windowManager.getControlWindow()
        const options: Electron.OpenDialogOptions = {
          title: 'Import PowerPoint Presentation',
          properties: ['openFile'],
          filters: [
            {
              name: 'All Presentations',
              extensions: ['pptx', 'ppt', 'ppsx', 'pps', 'pptm', 'ppsm', 'potx', 'pot', 'odp']
            },
            { name: 'All Files', extensions: ['*'] }
          ]
        }
        const picked = parent
          ? await dialog.showOpenDialog(parent, options)
          : await dialog.showOpenDialog(options)
        if (picked.canceled || picked.filePaths.length === 0) {
          return { ok: true, canceled: true }
        }
        filePath = picked.filePaths[0]
      }

      const conv = await convertPresentationFile(filePath, (progress) => {
        windowManager.broadcast(IPC_CHANNELS.PRESENTATION_IMPORT_PROGRESS, progress)
      })
      if (conv.canceled) {
        return { ok: true, canceled: true }
      }
      if (!conv.ok || conv.slides.length === 0) {
        return { ok: false, error: conv.error || 'Could not import presentation.' }
      }

      let workingPlans = structuredClone(state.servicePlans)
      let plan = workingPlans.find((p) => p.id === state.activePlanId) ?? workingPlans[0] ?? null
      if (!plan) {
        plan = {
          id: `plan-${Date.now()}`,
          name: 'Service Plan',
          dateLabel: 'Service Plan',
          categories: [{ id: 'cat-message', name: 'Message', order: 0 }],
          items: []
        }
        workingPlans = [plan]
        state.activePlanId = plan.id
      }

      const deckBaseName = (conv.deckName ?? 'Presentation').replace(/\.(pptx|ppt|ppsx|pps)$/i, '')
      const builtSlides: Slide[] = conv.slides.map((s, idx) => ({
        id: `ppt-${Date.now()}-${idx}-${randomUUID().slice(0, 4)}`,
        kind: s.kind,
        index: idx + 1,
        lines: s.lines,
        imageData: s.imageData,
        style: { ...DEFAULT_SLIDE_STYLE }
      }))

      const reindexItem = (item: ServiceItem): void => {
        let idx = 1
        for (const g of item.groups) {
          for (const sl of g.slides) {
            sl.index = idx++
          }
        }
      }

      let landedItemId: string | null = null

      if (params.targetMode === 'new-item') {
        let categoryId = params.targetCategoryId ?? plan.categories[0]?.id
        if (!categoryId || !plan.categories.some((c) => c.id === categoryId)) {
          categoryId = plan.categories[0]?.id ?? `cat-${Date.now()}`
          if (!plan.categories.some((c) => c.id === categoryId)) {
            plan.categories.push({ id: categoryId, name: 'Message', order: plan.categories.length })
          }
        }
        const itemId = `item-${Date.now()}`
        const newItem: ServiceItem = {
          id: itemId,
          title: deckBaseName,
          section: categoryId,
          type: 'sermon',
          accentColor: GROUP_COLORS.scripture,
          arrangements: ['Default'],
          activeArrangement: 'Default',
          groups: [
            {
              id: `${itemId}-g1`,
              label: deckBaseName.toUpperCase().slice(0, 24),
              color: GROUP_COLORS.scripture,
              slides: builtSlides
            }
          ]
        }
        plan.items.push(newItem)
        state.activeItemId = itemId
        landedItemId = itemId
      } else {
        const targetItemId = params.targetItemId ?? state.activeItemId
        const item = targetItemId ? plan.items.find((i) => i.id === targetItemId) : undefined
        if (!item) {
          return { ok: false, error: 'Target service item not found.' }
        }
        if (params.targetMode === 'append-section' && params.targetSectionId) {
          const group = item.groups.find((g) => g.id === params.targetSectionId)
          if (group) {
            group.slides.push(...builtSlides)
          } else {
            item.groups.push({
              id: `grp-${Date.now()}`,
              label: deckBaseName.toUpperCase().slice(0, 24),
              color: GROUP_COLORS.scripture,
              slides: builtSlides
            })
          }
        } else {
          item.groups.push({
            id: `grp-${Date.now()}`,
            label: deckBaseName.toUpperCase().slice(0, 24),
            color: GROUP_COLORS.scripture,
            slides: builtSlides
          })
        }
        reindexItem(item)
        state.activeItemId = item.id
        landedItemId = item.id
      }

      state.servicePlans = workingPlans
      state.activePlanId = plan.id
      await saveServicePlans(workingPlans)
      recomputeNextPreview()
      broadcastState()

      return {
        ok: true,
        state,
        deckName: conv.deckName,
        engine: conv.engine,
        slideCount: builtSlides.length,
        warnings: conv.warnings,
        targetItemId: landedItemId
      }
    }
  )

  // --- Navigation / Selection ---
  ipcMain.handle(IPC_CHANNELS.SET_ACTIVE_PLAN, (_event, planId: string | null) => {
    if (planId === null) {
      state.activePlanId = null
      state.activeItemId = null
      broadcastState()
      return state
    }
    const plan = state.servicePlans.find((p) => p.id === planId)
    if (plan) {
      state.activePlanId = plan.id
      state.activeItemId = plan.items[0]?.id ?? null
      broadcastState()
    }
    return state
  })

  ipcMain.handle(IPC_CHANNELS.SET_ACTIVE_ITEM, (_event, itemId: string | null) => {
    if (itemId === null) {
      state.activeItemId = null
      broadcastState()
      return state
    }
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

  // --- Live Triggering ---
  ipcMain.handle(IPC_CHANNELS.TRIGGER_MEDIA_LAYER, (_event, mediaItem: MediaAsset) => {
    const libAsset = state.mediaLibrary.find((m) => m.id === mediaItem.id) ?? mediaItem
    bgTriggerSeq += 1
    const effectiveMuted = Boolean(libAsset.audioMuted)
    state.liveState = {
      ...state.liveState,
      backgroundLayer: {
        mediaId: libAsset.id,
        type: libAsset.type,
        src: libAsset.src,
        preset: libAsset.preset,
        loop: libAsset.loop,
        muted: effectiveMuted,
        label: libAsset.name,
        triggerId: bgTriggerSeq,
        transition: resolveEffectiveTransition(undefined, state.liveState.transitionConfig.media)
      },
      videoAudio: {
        ...state.liveState.videoAudio,
        paused: false
      },
      clearFlags: {
        ...state.liveState.clearFlags,
        mediaCleared: false,
        audioCleared: effectiveMuted ? true : state.liveState.videoAudio.muted
      }
    }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(
    IPC_CHANNELS.TRIGGER_LYRIC_SLIDE,
    (_event, itemId: string, slideId: string) => {
      const found = findSlideInPlans(state.servicePlans, state.activePlanId, itemId, slideId)
      if (!found) return state

      applySlideLiveState(found.item, found.groupLabel, found.groupColor, found.slide)
      recomputeNextPreview()
      bumpRevision()
      broadcastState()
      return state
    }
  )

  ipcMain.handle(IPC_CHANNELS.CLEAR_LAYER, (_event, target: ClearTarget) => {
    const ls = state.liveState
    if (target === 'all') {
      bgTriggerSeq += 1
      lyricTriggerSeq += 1
      state.liveState = {
        ...ls,
        backgroundLayer: {
          mediaId: null,
          type: 'gradient',
          src: '',
          loop: false,
          muted: true,
          label: 'Cleared',
          triggerId: bgTriggerSeq,
          transition: { ...ls.transitionConfig.media }
        },
        lyricLayer: {
          itemId: null,
          slideId: null,
          lines: [],
          style: { ...DEFAULT_SLIDE_STYLE },
          triggerId: lyricTriggerSeq,
          transition: { ...ls.transitionConfig.slide },
          tempSlides: undefined,
          tempIndex: undefined
        },
        nextSlideLines: [],
        nextSlidePreview: null,
        propsVisible: false,
        clearFlags: { mediaCleared: true, slideCleared: true, audioCleared: true }
      }
    } else if (target === 'slide') {
      lyricTriggerSeq += 1
      state.liveState = {
        ...ls,
        lyricLayer: {
          itemId: null,
          slideId: null,
          lines: [],
          style: { ...DEFAULT_SLIDE_STYLE },
          triggerId: lyricTriggerSeq,
          transition: { ...ls.transitionConfig.slide },
          tempSlides: undefined,
          tempIndex: undefined
        },
        clearFlags: { ...ls.clearFlags, slideCleared: true }
      }
      recomputeNextPreview()
    } else if (target === 'media') {
      bgTriggerSeq += 1
      state.liveState = {
        ...ls,
        backgroundLayer: {
          mediaId: null,
          type: 'gradient',
          src: '',
          loop: false,
          muted: true,
          label: 'Cleared',
          triggerId: bgTriggerSeq,
          transition: { ...ls.transitionConfig.media }
        },
        clearFlags: { ...ls.clearFlags, mediaCleared: true }
      }
    } else if (target === 'audio') {
      state.liveState = {
        ...ls,
        backgroundLayer: { ...ls.backgroundLayer, muted: true },
        videoAudio: { ...ls.videoAudio, muted: true },
        clearFlags: { ...ls.clearFlags, audioCleared: true }
      }
    }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.STEP_SLIDE, (_event, direction: StepDirection) => {
    // Support stepping through temporary multi-slide Bible projection queue
    const tempSlides = state.liveState.lyricLayer.tempSlides
    if (tempSlides && tempSlides.length > 0 && !state.liveState.clearFlags.slideCleared) {
      const currentIdx = state.liveState.lyricLayer.tempIndex ?? 0
      const nextIdx =
        direction === 'next'
          ? Math.min(tempSlides.length - 1, currentIdx + 1)
          : Math.max(0, currentIdx - 1)
      if (nextIdx !== currentIdx) {
        lyricTriggerSeq += 1
        const chosen = tempSlides[nextIdx]
        state.liveState = {
          ...state.liveState,
          lyricLayer: {
            ...state.liveState.lyricLayer,
            lines: [...chosen.lines],
            referenceLabel: chosen.referenceLabel,
            tempIndex: nextIdx,
            triggerId: lyricTriggerSeq,
            transition: resolveEffectiveTransition(undefined, state.liveState.transitionConfig.slide)
          }
        }
        recomputeNextPreview()
        bumpRevision()
        broadcastState()
      }
      return state
    }

    if (!state.activePlanId) return state
    const plan = state.servicePlans.find((p) => p.id === state.activePlanId)
    const activeItemId = state.liveState.lyricLayer.itemId ?? state.activeItemId
    if (!plan || !activeItemId) return state
    const item = plan.items.find((i) => i.id === activeItemId)
    if (!item) return state

    const presentableSlides = item.groups.flatMap((g) =>
      g.slides.filter((s) => isPresentableSlide(s)).map((s) => ({ slide: s, group: g }))
    )
    if (presentableSlides.length === 0) return state

    const currentIndex = presentableSlides.findIndex(
      (entry) => entry.slide.id === state.liveState.lyricLayer.slideId
    )
    let nextIndex: number
    if (currentIndex === -1) {
      nextIndex = direction === 'next' ? 0 : presentableSlides.length - 1
    } else {
      nextIndex =
        direction === 'next'
          ? Math.min(presentableSlides.length - 1, currentIndex + 1)
          : Math.max(0, currentIndex - 1)
    }

    const chosen = presentableSlides[nextIndex]
    applySlideLiveState(item, chosen.group.label, chosen.group.color, chosen.slide)
    recomputeNextPreview()
    bumpRevision()
    broadcastState()
    return state
  })

  // --- Output & Stream Controls ---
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
        mode,
        state.outputs.stream.hidden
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
      state.outputs[outputKey] = {
        ...state.outputs[outputKey],
        enabled,
        hidden: enabled ? false : false
      }
      if (enabled) {
        windowManager.openOutputWindow(outputKey, state.outputs[outputKey].displayId, {
          alwaysOnTop: state.alwaysOnTop,
          streamBgMode: state.liveState.streamBgMode,
          hidden: false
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
    IPC_CHANNELS.SET_OUTPUT_BLACKOUT,
    (_event, outputKey: OutputKey | 'all', blackout: boolean) => {
      const keys: OutputKey[] = outputKey === 'all' ? ['main', 'stream', 'stage'] : [outputKey]
      for (const key of keys) {
        state.outputs[key] = { ...state.outputs[key], blackout }
      }
      broadcastState()
      return state
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.SET_OUTPUT_HIDDEN,
    (_event, outputKey: OutputKey | 'all', hidden: boolean) => {
      const keys: OutputKey[] = outputKey === 'all' ? ['main', 'stream', 'stage'] : [outputKey]
      for (const key of keys) {
        if (state.outputs[key].enabled) {
          state.outputs[key] = { ...state.outputs[key], hidden }
        }
      }
      windowManager.setOutputHidden(outputKey, hidden)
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
          streamBgMode: state.liveState.streamBgMode,
          hidden: state.outputs[outputKey].hidden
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

  // --- Plans & Transitions ---
  ipcMain.handle(IPC_CHANNELS.SAVE_SERVICE_PLANS, async (_event, plans: ServicePlan[]) => {
    const normalized = plans.map((p) => normalizeServicePlan(p))
    state.servicePlans = normalized

    // Clean up activePlanId / activeItemId if deleted
    let activePlan = state.servicePlans.find((p) => p.id === state.activePlanId) ?? null
    if (!activePlan) {
      activePlan = state.servicePlans[0] ?? null
      state.activePlanId = activePlan?.id ?? null
    }
    const activeItemExists =
      activePlan && state.activeItemId && activePlan.items.some((i) => i.id === state.activeItemId)
    if (!activeItemExists) {
      state.activeItemId = activePlan?.items[0]?.id ?? null
    }

    // If the currently live lyric slide still exists, sync text/style/transition edits immediately!
    const liveItemId = state.liveState.lyricLayer.itemId
    const liveSlideId = state.liveState.lyricLayer.slideId
    if (liveItemId && liveSlideId) {
      const updatedSlide = findSlideInPlans(state.servicePlans, state.activePlanId, liveItemId, liveSlideId)
      if (!updatedSlide) {
        // Item/slide was deleted while live -> clear lyric layer cleanly
        lyricTriggerSeq += 1
        state.liveState = {
          ...state.liveState,
          lyricLayer: {
            itemId: null,
            slideId: null,
            lines: [],
            imageData: null,
            style: { ...DEFAULT_SLIDE_STYLE },
            triggerId: lyricTriggerSeq,
            transition: { ...state.liveState.transitionConfig.slide }
          },
          clearFlags: { ...state.liveState.clearFlags, slideCleared: true }
        }
      } else {
        const bgCfg = updatedSlide.slide.background
        const nextBgLayer =
          bgCfg && typeof bgCfg.dimOpacity === 'number'
            ? { ...state.liveState.backgroundLayer, dimOpacity: Math.max(0, Math.min(85, bgCfg.dimOpacity)) }
            : state.liveState.backgroundLayer
        state.liveState = {
          ...state.liveState,
          backgroundLayer: nextBgLayer,
          lyricLayer: {
            ...state.liveState.lyricLayer,
            lines: [...updatedSlide.slide.lines],
            imageData: updatedSlide.slide.kind === 'image' ? updatedSlide.slide.imageData ?? null : null,
            groupLabel: updatedSlide.groupLabel,
            groupColor: updatedSlide.groupColor,
            style: normalizeSlideStyle(updatedSlide.slide.style),
            transition: resolveEffectiveTransition(
              updatedSlide.slide.transition,
              state.liveState.transitionConfig.slide
            ),
            referenceLabel: updatedSlide.slide.referenceLabel
          }
        }
      }
    }

    recomputeNextPreview()
    await saveServicePlans(normalized)
    cleanupUnusedSlideAssets(normalized, state.liveState.lyricLayer.imageData?.relativePath)
    broadcastState()
    return state
  })

  ipcMain.handle(
    IPC_CHANNELS.SAVE_TRANSITION_CONFIG,
    async (_event, config: GlobalTransitionConfig) => {
      const clamped: GlobalTransitionConfig = {
        slide: clampTransitionConfig(config.slide, DEFAULT_GLOBAL_TRANSITIONS.slide),
        media: clampTransitionConfig(config.media, DEFAULT_GLOBAL_TRANSITIONS.media)
      }
      state.liveState = {
        ...state.liveState,
        transitionConfig: clamped
      }
      await saveTransitionConfig(clamped)
      broadcastState()
      return state
    }
  )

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

  // --- Video Audio Controls & Codec Transcoding ---
  ipcMain.handle(IPC_CHANNELS.SET_VIDEO_AUDIO, (_event, partial: Partial<VideoAudioState>) => {
    const prev = state.liveState.videoAudio
    const nextVolume =
      typeof partial.volume === 'number' && Number.isFinite(partial.volume)
        ? Math.max(0, Math.min(1, partial.volume))
        : prev.volume
    const nextMuted = typeof partial.muted === 'boolean' ? partial.muted : prev.muted
    const next: VideoAudioState = {
      enabled: typeof partial.enabled === 'boolean' ? partial.enabled : prev.enabled,
      muted: nextMuted,
      volume: nextVolume,
      paused: typeof partial.paused === 'boolean' ? partial.paused : prev.paused
    }
    state.liveState = {
      ...state.liveState,
      videoAudio: next,
      clearFlags: {
        ...state.liveState.clearFlags,
        audioCleared: nextMuted || !next.enabled
      }
    }
    bumpRevision()
    broadcastState()
    return state
  })

  ipcMain.handle(
    IPC_CHANNELS.SET_MEDIA_AUDIO_MUTED,
    async (_event, mediaId: string, audioMuted: boolean) => {
      state.mediaLibrary = state.mediaLibrary.map((m) =>
        m.id === mediaId ? { ...m, audioMuted } : m
      )
      await saveMediaLibrary(state.mediaLibrary)
      if (state.liveState.backgroundLayer.mediaId === mediaId) {
        state.liveState = {
          ...state.liveState,
          backgroundLayer: {
            ...state.liveState.backgroundLayer,
            muted: audioMuted
          }
        }
        bumpRevision()
      }
      broadcastState()
      return state
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TRANSCODE_MEDIA,
    async (_event, mediaId: string): Promise<TranscodeMediaResult> => {
      const target = state.mediaLibrary.find((m) => m.id === mediaId)
      if (!target || target.type !== 'video') {
        return { ok: false, error: 'Video not found in media library.' }
      }
      const res = await transcodeMediaAsset(target)
      if (!res.ok || !res.asset) {
        return { ok: false, error: res.error || 'Video conversion failed.' }
      }
      state.mediaLibrary = state.mediaLibrary.map((m) =>
        m.id === mediaId ? res.asset! : m
      )
      await saveMediaLibrary(state.mediaLibrary)
      if (state.liveState.backgroundLayer.mediaId === mediaId) {
        bgTriggerSeq += 1
        state.liveState = {
          ...state.liveState,
          backgroundLayer: {
            ...state.liveState.backgroundLayer,
            src: res.asset.src,
            triggerId: bgTriggerSeq
          }
        }
        bumpRevision()
      }
      recomputeNextPreview()
      broadcastState()
      return { ok: true, state, asset: res.asset }
    }
  )

  // --- Backup Export & Import ---
  ipcMain.handle(IPC_CHANNELS.EXPORT_BACKUP, async (): Promise<ExportBackupResult> => {
    const today = new Date().toISOString().slice(0, 10)
    const defaultPath = join(app.getPath('documents'), `cali-backup-${today}.json`)
    const parent = windowManager.getControlWindow()
    const options: Electron.SaveDialogOptions = {
      title: 'Export Presenter Studio Backup',
      defaultPath,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }]
    }
    const result = parent
      ? await dialog.showSaveDialog(parent, options)
      : await dialog.showSaveDialog(options)

    if (result.canceled || !result.filePath) {
      return { ok: true, canceled: true }
    }

    try {
      const bundle: PresenterBackupFile = {
        app: 'cali',
        schemaVersion: 1,
        appVersion: app.getVersion(),
        exportedAt: new Date().toISOString(),
        data: {
          servicePlans: state.servicePlans,
          mediaLibrary: state.mediaLibrary,
          hiddenPresetIds: state.hiddenPresetIds,
          transitionConfig: state.liveState.transitionConfig,
          bibleConfig: state.bibleConfig,
          displayConfig: {
            outputs: {
              main: { displayId: state.outputs.main.displayId, enabled: false },
              stream: { displayId: state.outputs.stream.displayId, enabled: false },
              stage: { displayId: state.outputs.stage.displayId, enabled: false }
            },
            alwaysOnTop: state.alwaysOnTop
          }
        }
      }
      await writeFileAtomicAbs(result.filePath, JSON.stringify(bundle, null, 2))
      const totalItems = state.servicePlans.reduce((sum, p) => sum + p.items.length, 0)
      return {
        ok: true,
        filePath: result.filePath,
        counts: {
          plans: state.servicePlans.length,
          items: totalItems,
          media: state.mediaLibrary.length
        }
      }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to write backup.' }
    }
  })

  ipcMain.handle(IPC_CHANNELS.PREVIEW_BACKUP_IMPORT, async (): Promise<BackupPreviewResult> => {
    const parent = windowManager.getControlWindow()
    const options: Electron.OpenDialogOptions = {
      title: 'Select Backup File (JSON)',
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }]
    }
    const result = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) {
      return { ok: true, canceled: true }
    }

    const filePath = result.filePaths[0]
    const validation = validateAndParseBackupFile(filePath)
    if (!validation.ok || !validation.bundle) {
      return { ok: false, error: validation.error }
    }

    const { data, exportedAt, appVersion, schemaVersion } = validation.bundle
    const categoryCount = data.servicePlans.reduce((sum, p) => sum + p.categories.length, 0)
    const itemCount = data.servicePlans.reduce((sum, p) => sum + p.items.length, 0)
    const missingMediaCount = data.mediaLibrary.filter(
      (m) => m.type !== 'gradient' && !isLocalMediaFilePresent(m)
    ).length
    let missingSlideAssetCount = 0
    for (const plan of data.servicePlans) {
      for (const item of plan.items) {
        for (const group of item.groups) {
          for (const slide of group.slides) {
            if (slide.imageData?.relativePath && !isSlideAssetPresent(slide.imageData.relativePath)) {
              missingSlideAssetCount += 1
            }
          }
        }
      }
    }

    return {
      ok: true,
      filePath,
      summary: {
        exportedAt,
        appVersion,
        schemaVersion,
        planCount: data.servicePlans.length,
        categoryCount,
        itemCount,
        mediaCount: data.mediaLibrary.length,
        missingMediaCount,
        missingSlideAssetCount,
        includesDisplayConfig: Boolean(data.displayConfig),
        includesTransitionConfig: Boolean(data.transitionConfig),
        includesBibleConfig: Boolean(data.bibleConfig)
      }
    }
  })

  ipcMain.handle(
    IPC_CHANNELS.APPLY_BACKUP_IMPORT,
    async (_event, params: ImportBackupParams): Promise<ImportBackupResult> => {
      const validation = validateAndParseBackupFile(params.filePath)
      if (!validation.ok || !validation.bundle) {
        return { ok: false, error: validation.error }
      }

      const { data } = validation.bundle
      let plansImported = 0
      let itemsImported = 0
      let mediaImported = 0

      if (params.mode === 'replace') {
        const nextHidden = data.hiddenPresetIds ?? []
        const presetIds = new Set(DEFAULT_MEDIA_LIBRARY.map((p) => p.id))
        const hiddenSet = new Set(nextHidden)
        const visiblePresets = structuredClone(DEFAULT_MEDIA_LIBRARY).filter((p) => !hiddenSet.has(p.id))
        const importedUserMedia = data.mediaLibrary
          .filter((m) => !presetIds.has(m.id) && m.type !== 'gradient')
          .map((m) => ({ ...m, missing: !isLocalMediaFilePresent(m) }))

        state.hiddenPresetIds = nextHidden
        state.mediaLibrary = [...visiblePresets, ...importedUserMedia]
        hydrateMediaAllowlist(state.mediaLibrary)

        state.servicePlans = data.servicePlans
        state.activePlanId = data.servicePlans[0]?.id ?? null
        state.activeItemId = data.servicePlans[0]?.items[0]?.id ?? null

        if (data.transitionConfig) {
          state.liveState = {
            ...state.liveState,
            transitionConfig: data.transitionConfig
          }
          await saveTransitionConfig(data.transitionConfig)
        }
        if (data.bibleConfig) {
          const validTrans = state.bibleTranslations
          state.bibleConfig = {
            ...DEFAULT_BIBLE_CONFIG,
            ...data.bibleConfig,
            activeTranslationId:
              data.bibleConfig.activeTranslationId &&
              validTrans.some((t) => t.id === data.bibleConfig!.activeTranslationId)
                ? data.bibleConfig.activeTranslationId
                : validTrans[0]?.id ?? null,
            compareTranslationId:
              data.bibleConfig.compareTranslationId &&
              validTrans.some((t) => t.id === data.bibleConfig!.compareTranslationId)
                ? data.bibleConfig.compareTranslationId
                : null
          }
          await saveBibleConfig(state.bibleConfig)
        }
        if (params.includeDisplayConfig && data.displayConfig) {
          state.alwaysOnTop = data.displayConfig.alwaysOnTop
          for (const key of ['main', 'stream', 'stage'] as OutputKey[]) {
            const savedId = data.displayConfig.outputs[key]?.displayId ?? null
            const connected = savedId !== null && state.displays.some((d) => d.id === savedId)
            state.outputs[key].displayId = connected ? savedId : null
          }
          persistDisplayConfig()
        }

        // Reset stale live layers safely
        bgTriggerSeq += 1
        lyricTriggerSeq += 1
        state.liveState = createEmptyLiveState(state.liveState.transitionConfig)

        await saveHiddenPresetIds(state.hiddenPresetIds)
        await saveMediaLibrary(state.mediaLibrary)
        await saveServicePlans(state.servicePlans)

        plansImported = data.servicePlans.length
        itemsImported = data.servicePlans.reduce((s, p) => s + p.items.length, 0)
        mediaImported = importedUserMedia.length
      } else {
        // Merge with existing, remapping colliding IDs cleanly
        const existingMediaIds = new Set(state.mediaLibrary.map((m) => m.id))
        const mediaSrcMap = new Map<string, string>()
        state.mediaLibrary.forEach((m) => mediaSrcMap.set(m.src, m.id))
        const mediaIdRemap = new Map<string, string>()

        const newMediaToAdd: MediaAsset[] = []
        for (const m of data.mediaLibrary) {
          if (mediaSrcMap.has(m.src)) {
            mediaIdRemap.set(m.id, mediaSrcMap.get(m.src)!)
            continue
          }
          const nextId = existingMediaIds.has(m.id) ? `${m.id}-${randomUUID().slice(0, 5)}` : m.id
          existingMediaIds.add(nextId)
          mediaIdRemap.set(m.id, nextId)
          const clone = { ...m, id: nextId, missing: m.type !== 'gradient' && !isLocalMediaFilePresent(m) }
          newMediaToAdd.push(clone)
          mediaSrcMap.set(clone.src, clone.id)
        }

        if (newMediaToAdd.length > 0) {
          state.mediaLibrary = [...state.mediaLibrary, ...newMediaToAdd]
          hydrateMediaAllowlist(newMediaToAdd)
          await saveMediaLibrary(state.mediaLibrary)
          mediaImported = newMediaToAdd.length
        }

        const existingPlanIds = new Set(state.servicePlans.map((p) => p.id))
        const existingItemIds = new Set(state.servicePlans.flatMap((p) => p.items.map((i) => i.id)))
        const clonedPlans: ServicePlan[] = data.servicePlans.map((plan) => {
          const planId = existingPlanIds.has(plan.id) ? `${plan.id}-${randomUUID().slice(0, 5)}` : plan.id
          existingPlanIds.add(planId)
          const catRemap = new Map<string, string>()
          const categories = plan.categories.map((c) => {
            const cid = c.id
            catRemap.set(c.id, cid)
            return { ...c, id: cid }
          })
          const items = plan.items.map((item) => {
            const itemId = existingItemIds.has(item.id) ? `${item.id}-${randomUUID().slice(0, 5)}` : item.id
            existingItemIds.add(itemId)
            itemsImported += 1
            return {
              ...item,
              id: itemId,
              section: catRemap.get(item.section) ?? item.section,
              groups: item.groups.map((g) => ({
                ...g,
                id: `${itemId}-${randomUUID().slice(0, 5)}`,
                slides: g.slides.map((s) => ({
                  ...s,
                  id: `${itemId}-s-${randomUUID().slice(0, 5)}`,
                  mediaId: s.mediaId ? mediaIdRemap.get(s.mediaId) ?? s.mediaId : undefined,
                  background: s.background
                    ? {
                        ...s.background,
                        mediaId: s.background.mediaId
                          ? mediaIdRemap.get(s.background.mediaId) ?? s.background.mediaId
                          : null
                      }
                    : undefined
                }))
              }))
            }
          })
          return { ...plan, id: planId, categories, items }
        })

        state.servicePlans = [...state.servicePlans, ...clonedPlans]
        await saveServicePlans(state.servicePlans)
        plansImported = clonedPlans.length

        if (!state.activePlanId && state.servicePlans.length > 0) {
          state.activePlanId = state.servicePlans[0].id
          state.activeItemId = state.servicePlans[0].items[0]?.id ?? null
        }
      }

      recomputeNextPreview()
      broadcastState()
      return {
        ok: true,
        state,
        summary: {
          mode: params.mode,
          plansImported,
          itemsImported,
          mediaImported
        }
      }
    }
  )

  // --- Factory Reset ---
  ipcMain.handle(IPC_CHANNELS.RESET_ALL_DATA, async () => {
    windowManager.closeAllOutputWindows()
    wipeAllPersistedFilesSync()
    clearBibleCache()
    try {
      await session.defaultSession.clearStorageData()
      await session.defaultSession.clearCache()
    } catch {
      // Ignore transient cache clear errors
    }

    bgTriggerSeq = 0
    lyricTriggerSeq = 0
    const bibleTranslations = discoverBibleTranslations()
    const freshBibleConfig: BibleConfig = {
      ...structuredClone(DEFAULT_BIBLE_CONFIG),
      activeTranslationId: bibleTranslations[0]?.id ?? null
    }
    const freshDisplays = windowManager.getDisplays()

    state = createInitialAppState(
      [],
      structuredClone(DEFAULT_MEDIA_LIBRARY),
      freshDisplays,
      {
        hiddenPresetIds: [],
        transitionConfig: structuredClone(DEFAULT_GLOBAL_TRANSITIONS),
        bibleConfig: freshBibleConfig,
        bibleTranslations,
        platform: process.platform
      }
    )

    broadcastState()
    return state
  })

  // --- Bible ---
  ipcMain.handle(IPC_CHANNELS.BIBLE_LIST_TRANSLATIONS, () => {
    state.bibleTranslations = discoverBibleTranslations()
    return state.bibleTranslations
  })

  ipcMain.handle(
    IPC_CHANNELS.BIBLE_GET_CHAPTER,
    (_event, translationId: string, bookId: number, chapter: number) => {
      return getBibleChapter(translationId, bookId, chapter)
    }
  )

  ipcMain.handle(IPC_CHANNELS.BIBLE_LOOKUP, (_event, translationId: string, query: string) => {
    return lookupBibleQuery(translationId, query)
  })

  ipcMain.handle(IPC_CHANNELS.BIBLE_IMPORT_TRANSLATION, async () => {
    const res = await importBibleTranslationDialog(windowManager.getControlWindow())
    if (res.ok && res.translation) {
      state.bibleTranslations = discoverBibleTranslations()
      if (!state.bibleConfig.activeTranslationId) {
        state.bibleConfig = { ...state.bibleConfig, activeTranslationId: res.translation.id }
        await saveBibleConfig(state.bibleConfig)
      }
      broadcastState()
    }
    return res
  })

  ipcMain.handle(IPC_CHANNELS.BIBLE_DELETE_TRANSLATION, async (_event, translationId: string) => {
    const res = deleteImportedBibleTranslation(translationId)
    if (!res.ok) {
      return { ok: false, state, error: res.error }
    }
    state.bibleTranslations = discoverBibleTranslations()
    if (state.bibleConfig.activeTranslationId === translationId) {
      state.bibleConfig = {
        ...state.bibleConfig,
        activeTranslationId: state.bibleTranslations[0]?.id ?? null
      }
    }
    if (state.bibleConfig.compareTranslationId === translationId) {
      state.bibleConfig = { ...state.bibleConfig, compareTranslationId: null }
    }
    await saveBibleConfig(state.bibleConfig)
    broadcastState()
    return { ok: true, state }
  })

  ipcMain.handle(IPC_CHANNELS.BIBLE_SAVE_CONFIG, async (_event, partial: Partial<BibleConfig>) => {
    state.bibleConfig = {
      ...state.bibleConfig,
      ...partial,
      recentRefs: Array.isArray(partial.recentRefs)
        ? partial.recentRefs.slice(0, 15)
        : state.bibleConfig.recentRefs
    }
    await saveBibleConfig(state.bibleConfig)
    broadcastState()
    return state
  })

  ipcMain.handle(IPC_CHANNELS.BIBLE_COPY_TEXT, (_event, text: string) => {
    clipboard.writeText(text)
    return { ok: true }
  })

  ipcMain.handle(
    IPC_CHANNELS.BIBLE_INSERT_TO_SLIDE,
    async (_event, payload: BibleInsertPayload): Promise<BibleInsertResult> => {
      const chunks = splitVersesIntoSlides(
        payload.verses,
        payload.referenceLabel,
        payload.translationAbbr,
        {
          splitMode: payload.splitMode,
          includeTranslationInSlide: payload.includeTranslationInSlide,
          includeVerseNumbers: payload.includeVerseNumbers,
          maxLinesPerSlide: payload.maxLinesPerSlide ?? state.bibleConfig.maxLinesPerSlide,
          maxCharsPerSlide: payload.maxCharsPerSlide ?? state.bibleConfig.maxCharsPerSlide
        }
      )

      if (chunks.length === 0) {
        return { ok: false, error: 'No verses selected to insert.' }
      }

      if (payload.targetMode === 'send-live') {
        lyricTriggerSeq += 1
        state.liveState = {
          ...state.liveState,
          lyricLayer: {
            itemId: null,
            slideId: null,
            lines: [...chunks[0].lines],
            groupLabel: 'SCRIPTURE',
            groupColor: GROUP_COLORS.scripture,
            style: { ...DEFAULT_SLIDE_STYLE },
            triggerId: lyricTriggerSeq,
            transition: resolveEffectiveTransition(undefined, state.liveState.transitionConfig.slide),
            referenceLabel: chunks[0].referenceLabel,
            tempSlides: chunks.length > 1 ? chunks : undefined,
            tempIndex: chunks.length > 1 ? 0 : undefined
          },
          clearFlags: { ...state.liveState.clearFlags, slideCleared: false }
        }
        recomputeNextPreview()
        bumpRevision()
        broadcastState()
        return { ok: true, state, insertedCount: chunks.length }
      }

      // Ensure a service plan exists if inserting into a plan
      let workingPlans = structuredClone(state.servicePlans)
      let plan = workingPlans.find((p) => p.id === state.activePlanId) ?? workingPlans[0] ?? null
      if (!plan) {
        plan = {
          id: `plan-${Date.now()}`,
          name: 'Service Plan',
          dateLabel: 'Service Plan',
          categories: [{ id: 'cat-message', name: 'Message', order: 0 }],
          items: []
        }
        workingPlans = [plan]
        state.activePlanId = plan.id
      }

      const reindexItem = (item: ServiceItem): void => {
        let idx = 1
        for (const g of item.groups) {
          for (const s of g.slides) {
            s.index = idx++
          }
        }
      }

      if (payload.targetMode === 'new-item') {
        let categoryId = payload.targetCategoryId ?? plan.categories[0]?.id
        if (!categoryId) {
          categoryId = `cat-${Date.now()}`
          plan.categories.push({ id: categoryId, name: 'Message', order: 0 })
        }
        const itemId = `item-${Date.now()}`
        const newItem: ServiceItem = {
          id: itemId,
          title: payload.referenceLabel,
          section: categoryId,
          type: 'scripture',
          accentColor: GROUP_COLORS.scripture,
          arrangements: ['Default'],
          activeArrangement: 'Default',
          groups: [
            {
              id: `${itemId}-g1`,
              label: 'SCRIPTURE',
              color: GROUP_COLORS.scripture,
              slides: chunks.map((chunk, i) => ({
                id: `${itemId}-s${i + 1}-${randomUUID().slice(0, 4)}`,
                kind: 'lyric' as const,
                index: i + 1,
                lines: chunk.lines,
                style: { ...DEFAULT_SLIDE_STYLE },
                referenceLabel: chunk.referenceLabel
              }))
            }
          ]
        }
        plan.items.push(newItem)
        state.servicePlans = workingPlans
        state.activePlanId = plan.id
        state.activeItemId = itemId
        await saveServicePlans(workingPlans)
        recomputeNextPreview()
        broadcastState()
        return { ok: true, state, insertedCount: chunks.length, targetItemId: itemId }
      }

      // 'fill-empty' or 'append-slides'
      const targetItemId = payload.targetItemId ?? state.activeItemId
      let item = targetItemId ? plan.items.find((i) => i.id === targetItemId) : undefined
      if (!item) {
        // Fallback smoothly to creating a Scripture item
        let categoryId = plan.categories[0]?.id
        if (!categoryId) {
          categoryId = `cat-${Date.now()}`
          plan.categories.push({ id: categoryId, name: 'Message', order: 0 })
        }
        const newId = `item-${Date.now()}`
        item = {
          id: newId,
          title: payload.referenceLabel,
          section: categoryId,
          type: 'scripture',
          accentColor: GROUP_COLORS.scripture,
          arrangements: ['Default'],
          activeArrangement: 'Default',
          groups: []
        }
        plan.items.push(item)
        state.activeItemId = newId
      }

      let landedSlideId: string | null = null

      if (payload.targetMode === 'fill-empty') {
        let filled = false
        for (const group of item.groups) {
          const slideIdx = group.slides.findIndex((s) => {
            if (payload.targetSlideId) return s.id === payload.targetSlideId
            return s.kind === 'blank' || (s.kind === 'lyric' && s.lines.every((l) => !l.trim()))
          })
          if (slideIdx !== -1) {
            const targetSlide = group.slides[slideIdx]
            targetSlide.kind = 'lyric'
            targetSlide.lines = chunks[0].lines
            targetSlide.referenceLabel = chunks[0].referenceLabel
            targetSlide.style = normalizeSlideStyle(targetSlide.style)
            landedSlideId = targetSlide.id

            // Insert any additional split chunks immediately after the filled slide
            if (chunks.length > 1) {
              const extraSlides = chunks.slice(1).map((c, idx) => ({
                id: `slide-${Date.now()}-${idx}-${randomUUID().slice(0, 4)}`,
                kind: 'lyric' as const,
                index: 0,
                lines: c.lines,
                style: normalizeSlideStyle(targetSlide.style),
                referenceLabel: c.referenceLabel
              }))
              group.slides.splice(slideIdx + 1, 0, ...extraSlides)
            }
            filled = true
            break
          }
        }
        if (!filled) {
          // No empty slide found — append cleanly in a Scripture section
          let group = item.groups.find((g) => g.label.toUpperCase().includes('SCRIPTURE'))
          if (!group) {
            group = {
              id: `grp-${Date.now()}`,
              label: 'SCRIPTURE',
              color: GROUP_COLORS.scripture,
              slides: []
            }
            item.groups.push(group)
          }
          const newSlides = chunks.map((c, idx) => ({
            id: `slide-${Date.now()}-${idx}-${randomUUID().slice(0, 4)}`,
            kind: 'lyric' as const,
            index: 0,
            lines: c.lines,
            style: { ...DEFAULT_SLIDE_STYLE },
            referenceLabel: c.referenceLabel
          }))
          group.slides.push(...newSlides)
          landedSlideId = newSlides[0]?.id ?? null
        }
      } else {
        // append-slides
        let group = payload.targetSectionId
          ? item.groups.find((g) => g.id === payload.targetSectionId)
          : item.groups.find((g) => g.label.toUpperCase().includes('SCRIPTURE'))
        if (!group) {
          group = {
            id: `grp-${Date.now()}`,
            label: 'SCRIPTURE',
            color: GROUP_COLORS.scripture,
            slides: []
          }
          item.groups.push(group)
        }
        const newSlides = chunks.map((c, idx) => ({
          id: `slide-${Date.now()}-${idx}-${randomUUID().slice(0, 4)}`,
          kind: 'lyric' as const,
          index: 0,
          lines: c.lines,
          style: { ...DEFAULT_SLIDE_STYLE },
          referenceLabel: c.referenceLabel
        }))
        group.slides.push(...newSlides)
        landedSlideId = newSlides[0]?.id ?? null
      }

      reindexItem(item)
      state.servicePlans = workingPlans
      state.activePlanId = plan.id
      state.activeItemId = item.id
      await saveServicePlans(workingPlans)
      recomputeNextPreview()
      broadcastState()
      return {
        ok: true,
        state,
        insertedCount: chunks.length,
        targetItemId: item.id,
        targetSlideId: landedSlideId
      }
    }
  )

  ipcMain.on(IPC_CHANNELS.WINDOW_CONTROL, (_event, action: 'minimize' | 'maximize' | 'close') => {
    windowManager.handleControlWindowAction(action)
  })
}

export function notifyDisplaysChanged(windowManager: WindowManager): void {
  const displays = windowManager.getDisplays()
  state.displays = displays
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
