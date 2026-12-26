import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type {
  AppState,
  BackupPreviewResult,
  BibleConfig,
  BibleImportResult,
  BibleInsertPayload,
  BibleInsertResult,
  BibleLookupResult,
  BibleTranslationMeta,
  BibleVerse,
  ClearTarget,
  DeleteMediaResult,
  DisplayInfo,
  ExportBackupResult,
  GlobalTransitionConfig,
  IdentifyPayload,
  ImportBackupParams,
  ImportBackupResult,
  ImportMediaResult,
  ImportPresentationParams,
  ImportPresentationResult,
  ImportSlideImagesResult,
  MediaAsset,
  OutputKey,
  PresentationEngineInfo,
  PresentationImportProgress,
  PresenterAPI,
  ReplaceSlideImageParams,
  ReplaceSlideImageResult,
  ServicePlan,
  StepDirection,
  StreamBgMode,
  StreamStyle,
  TranscodeMediaResult,
  VideoAudioState,
  WorkspaceMode
} from '../shared/types'
import { IPC_CHANNELS } from '../shared/types'

const api: PresenterAPI = {
  platform: process.platform,
  getInitialState: () => ipcRenderer.invoke(IPC_CHANNELS.GET_INITIAL_STATE) as Promise<AppState>,
  getDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.GET_DISPLAYS) as Promise<DisplayInfo[]>,
  loadServicePlans: () => ipcRenderer.invoke(IPC_CHANNELS.LOAD_SERVICE_PLANS) as Promise<ServicePlan[]>,
  importMediaFiles: () => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_MEDIA_FILES) as Promise<ImportMediaResult>,
  deleteMedia: (mediaId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.DELETE_MEDIA, mediaId) as Promise<DeleteMediaResult>,
  restoreDefaultPresets: () =>
    ipcRenderer.invoke(IPC_CHANNELS.RESTORE_DEFAULT_PRESETS) as Promise<AppState>,

  importSlideImages: (params?: { filePaths?: string[] }) =>
    ipcRenderer.invoke(IPC_CHANNELS.IMPORT_SLIDE_IMAGES, params) as Promise<ImportSlideImagesResult>,
  replaceSlideImage: (params: ReplaceSlideImageParams) =>
    ipcRenderer.invoke(IPC_CHANNELS.REPLACE_SLIDE_IMAGE, params) as Promise<ReplaceSlideImageResult>,
  importPresentation: (params: ImportPresentationParams) =>
    ipcRenderer.invoke(IPC_CHANNELS.IMPORT_PRESENTATION, params) as Promise<ImportPresentationResult>,
  cancelPresentationImport: () =>
    ipcRenderer.invoke(IPC_CHANNELS.CANCEL_PRESENTATION_IMPORT) as Promise<{ ok: boolean }>,
  detectPresentationEngine: () =>
    ipcRenderer.invoke(IPC_CHANNELS.DETECT_PRESENTATION_ENGINE) as Promise<PresentationEngineInfo>,
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file)
    } catch {
      return ''
    }
  },
  onPresentationImportProgress: (callback: (progress: PresentationImportProgress) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: PresentationImportProgress): void => {
      callback(progress)
    }
    ipcRenderer.on(IPC_CHANNELS.PRESENTATION_IMPORT_PROGRESS, handler)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.PRESENTATION_IMPORT_PROGRESS, handler)
    }
  },

  setActivePlan: (planId: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_ACTIVE_PLAN, planId) as Promise<AppState>,
  setActiveItem: (itemId: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_ACTIVE_ITEM, itemId) as Promise<AppState>,
  setActiveMode: (mode: WorkspaceMode) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_ACTIVE_MODE, mode) as Promise<AppState>,
  triggerMediaLayer: (mediaItem: MediaAsset) =>
    ipcRenderer.invoke(IPC_CHANNELS.TRIGGER_MEDIA_LAYER, mediaItem) as Promise<AppState>,
  triggerLyricSlide: (itemId: string, slideId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.TRIGGER_LYRIC_SLIDE, itemId, slideId) as Promise<AppState>,
  clearLayer: (target: ClearTarget) =>
    ipcRenderer.invoke(IPC_CHANNELS.CLEAR_LAYER, target) as Promise<AppState>,
  stepSlide: (direction: StepDirection) =>
    ipcRenderer.invoke(IPC_CHANNELS.STEP_SLIDE, direction) as Promise<AppState>,
  setStreamStyle: (style: StreamStyle) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_STREAM_STYLE, style) as Promise<AppState>,
  setStreamBgMode: (mode: StreamBgMode) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_STREAM_BG_MODE, mode) as Promise<AppState>,
  toggleOutputFreeze: (outputKey: OutputKey) =>
    ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_OUTPUT_FREEZE, outputKey) as Promise<AppState>,
  setOutputEnabled: (outputKey: OutputKey, enabled: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_OUTPUT_ENABLED, outputKey, enabled) as Promise<AppState>,
  setOutputBlackout: (outputKey: OutputKey | 'all', blackout: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_OUTPUT_BLACKOUT, outputKey, blackout) as Promise<AppState>,
  setOutputHidden: (outputKey: OutputKey | 'all', hidden: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_OUTPUT_HIDDEN, outputKey, hidden) as Promise<AppState>,
  assignOutputDisplay: (outputKey: OutputKey, displayId: number | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSIGN_OUTPUT_DISPLAY, outputKey, displayId) as Promise<AppState>,
  setAlwaysOnTop: (enabled: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_ALWAYS_ON_TOP, enabled) as Promise<AppState>,
  identifyDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.IDENTIFY_DISPLAYS) as Promise<void>,
  saveServicePlans: (plans: ServicePlan[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAVE_SERVICE_PLANS, plans) as Promise<AppState>,
  saveTransitionConfig: (config: GlobalTransitionConfig) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAVE_TRANSITION_CONFIG, config) as Promise<AppState>,
  setStageMessage: (message: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_STAGE_MESSAGE, message) as Promise<AppState>,
  toggleProps: () => ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_PROPS) as Promise<AppState>,
  setVideoAudio: (partial: Partial<VideoAudioState>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_VIDEO_AUDIO, partial) as Promise<AppState>,
  setMediaAudioMuted: (mediaId: string, audioMuted: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_MEDIA_AUDIO_MUTED, mediaId, audioMuted) as Promise<AppState>,
  transcodeMedia: (mediaId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.TRANSCODE_MEDIA, mediaId) as Promise<TranscodeMediaResult>,

  exportBackup: () => ipcRenderer.invoke(IPC_CHANNELS.EXPORT_BACKUP) as Promise<ExportBackupResult>,
  previewBackupImport: () =>
    ipcRenderer.invoke(IPC_CHANNELS.PREVIEW_BACKUP_IMPORT) as Promise<BackupPreviewResult>,
  applyBackupImport: (params: ImportBackupParams) =>
    ipcRenderer.invoke(IPC_CHANNELS.APPLY_BACKUP_IMPORT, params) as Promise<ImportBackupResult>,
  resetAllData: () => ipcRenderer.invoke(IPC_CHANNELS.RESET_ALL_DATA) as Promise<AppState>,

  bibleListTranslations: () =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_LIST_TRANSLATIONS) as Promise<BibleTranslationMeta[]>,
  bibleGetChapter: (translationId: string, bookId: number, chapter: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_GET_CHAPTER, translationId, bookId, chapter) as Promise<BibleVerse[]>,
  bibleLookup: (translationId: string, query: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_LOOKUP, translationId, query) as Promise<BibleLookupResult>,
  bibleImportTranslation: () =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_IMPORT_TRANSLATION) as Promise<BibleImportResult>,
  bibleDeleteTranslation: (translationId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_DELETE_TRANSLATION, translationId) as Promise<{ ok: boolean; state: AppState; error?: string }>,
  bibleSaveConfig: (partial: Partial<BibleConfig>) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_SAVE_CONFIG, partial) as Promise<AppState>,
  bibleCopyText: (text: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_COPY_TEXT, text) as Promise<{ ok: boolean }>,
  bibleInsertToSlide: (payload: BibleInsertPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.BIBLE_INSERT_TO_SLIDE, payload) as Promise<BibleInsertResult>,

  windowControl: (action: 'minimize' | 'maximize' | 'close') => {
    ipcRenderer.send(IPC_CHANNELS.WINDOW_CONTROL, action)
  },

  onStateUpdate: (callback: (state: AppState) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, nextState: AppState): void => {
      callback(nextState)
    }
    ipcRenderer.on(IPC_CHANNELS.STATE_UPDATED, handler)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.STATE_UPDATED, handler)
    }
  },
  onDisplaysChanged: (callback: (displays: DisplayInfo[]) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, displays: DisplayInfo[]): void => {
      callback(displays)
    }
    ipcRenderer.on(IPC_CHANNELS.DISPLAYS_CHANGED, handler)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.DISPLAYS_CHANGED, handler)
    }
  },
  onIdentifyToggle: (callback: (payload: IdentifyPayload) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: IdentifyPayload): void => {
      callback(payload)
    }
    ipcRenderer.on(IPC_CHANNELS.IDENTIFY_TOGGLE, handler)
    return () => {
      ipcRenderer.removeListener(IPC_CHANNELS.IDENTIFY_TOGGLE, handler)
    }
  }
}

contextBridge.exposeInMainWorld('presenterAPI', api)
