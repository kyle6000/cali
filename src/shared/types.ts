export type WorkspaceMode = 'show' | 'edit' | 'reflow' | 'media' | 'bible'
export type OutputKey = 'main' | 'stream' | 'stage'
export type StreamStyle = 'fullscreen' | 'lower-third'
export type StreamBgMode = 'solid' | 'chroma' | 'transparent'
export type ClearTarget = 'all' | 'slide' | 'media' | 'audio'
export type StepDirection = 'next' | 'prev'
export type MediaType = 'gradient' | 'gif' | 'video'
export type SlideKind = 'media' | 'lyric' | 'blank' | 'image'

export type SlideImageFit = 'contain' | 'cover'

export interface SlideImageData {
  assetId: string
  fileName: string
  relativePath: string
  mimeType: string
  fit: SlideImageFit
  bgColor: string
  deckId?: string
  deckName?: string
  slideIndex?: number
  speakerNotes?: string
  unsupportedCodec?: boolean
}

export type SlideBackgroundAction = 'inherit' | 'set' | 'clear'

export interface SlideBackgroundConfig {
  action: SlideBackgroundAction
  mediaId: string | null
  /** 0–85 (% dark scrim over BG for legibility, default: 25) */
  dimOpacity?: number
  /** true = 0ms cut bypass for BG; false/undefined = use active media transition */
  instantSwitch?: boolean
}
export type ServiceItemType =
  | 'song'
  | 'announcement'
  | 'countdown'
  | 'media'
  | 'sermon'
  | 'scripture'
  | 'offering'
  | 'transition'
  | 'custom'

export type TextHorizontalAlign = 'left' | 'center' | 'right'
export type TextVerticalAlign = 'top' | 'middle' | 'bottom'

export interface SlideTextStyle {
  fontFamily: string
  fontSize: number
  textAlign: TextHorizontalAlign
  verticalAlign: TextVerticalAlign
}

export const DEFAULT_SLIDE_STYLE: SlideTextStyle = {
  fontFamily: 'modern-sans',
  fontSize: 56,
  textAlign: 'center',
  verticalAlign: 'middle'
}

export type TransitionEffect =
  | 'cut'
  | 'dissolve'
  | 'fade-black'
  | 'push-left'
  | 'push-right'
  | 'push-up'
  | 'push-down'
  | 'zoom-in'
  | 'zoom-out'
  | 'wipe-left'
  | 'wipe-right'
  | 'blur-fade'

export type TransitionEasing =
  | 'linear'
  | 'ease'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'cinematic'

export interface TransitionConfig {
  effect: TransitionEffect
  durationMs: number
  easing: TransitionEasing
  delayMs: number
}

export interface GlobalTransitionConfig {
  slide: TransitionConfig
  media: TransitionConfig
}

export interface MediaAsset {
  id: string
  name: string
  type: MediaType
  /** For built-in gradients, this is a preset key; for local files, a media://library/<id> URL */
  src: string
  preset?: string
  loop: boolean
  muted: boolean
  /** Optional per-media sound toggle (false = play with sound when active; true = silent loop) */
  audioMuted?: boolean
  durationLabel?: string
  addedAt?: string
  /** Optional raw file path metadata for missing-file checks and media://library/<id> resolution */
  localPath?: string
  /** Relative path under userData for auto-transcoded WebM (VP9 + Opus), e.g., "media-cache/<id>.webm" */
  transcodedPath?: string
  hasAudio?: boolean
  missing?: boolean
}

export interface VideoAudioState {
  enabled: boolean
  muted: boolean
  /** 0.0 to 1.0 */
  volume: number
  paused: boolean
}

export type AudioLeader = 'output-main' | 'control-preview' | 'none'

export interface TranscodeMediaResult {
  ok: boolean
  state?: AppState
  asset?: MediaAsset
  error?: string
}

export interface BackgroundLayerState {
  mediaId: string | null
  type: MediaType
  src: string
  preset?: string
  loop: boolean
  muted: boolean
  label?: string
  dimOpacity?: number
  triggerId: number
  transition?: TransitionConfig
}

export interface LyricLayerState {
  itemId: string | null
  slideId: string | null
  lines: string[]
  imageData?: SlideImageData | null
  groupLabel?: string
  groupColor?: string
  style: SlideTextStyle
  triggerId: number
  transition?: TransitionConfig
  /** Optional quick scripture projection metadata */
  referenceLabel?: string
  /** Multi-slide temporary queue when projecting Bible verses via "Go Live" */
  tempSlides?: Array<{ lines: string[]; referenceLabel?: string }>
  tempIndex?: number
}

export interface NextSlidePreview {
  itemId: string | null
  slideId: string | null
  kind?: SlideKind
  lines: string[]
  imageData?: SlideImageData | null
  backgroundLayer?: BackgroundLayerState | null
  backgroundAction?: SlideBackgroundAction
  backgroundLabel?: string
  groupLabel?: string
  groupColor?: string
  slideIndex?: number
  style: SlideTextStyle
  isEndOfItem?: boolean
}

export interface ClearFlags {
  mediaCleared: boolean
  slideCleared: boolean
  audioCleared: boolean
}

export interface LiveState {
  backgroundLayer: BackgroundLayerState
  lyricLayer: LyricLayerState
  nextSlideLines: string[]
  nextSlidePreview: NextSlidePreview | null
  propsVisible: boolean
  stageMessage: string | null
  streamStyle: StreamStyle
  streamBgMode: StreamBgMode
  transitionConfig: GlobalTransitionConfig
  clearFlags: ClearFlags
  videoAudio: VideoAudioState
  revision: number
}

export interface OutputConfig {
  enabled: boolean
  displayId: number | null
  frozen: boolean
  blackout: boolean
  hidden: boolean
  identifyActive: boolean
}

export type OutputsState = Record<OutputKey, OutputConfig>

export interface Slide {
  id: string
  kind: SlideKind
  index: number
  lines: string[]
  mediaId?: string
  imageData?: SlideImageData
  background?: SlideBackgroundConfig
  label?: string
  cue?: string
  style?: SlideTextStyle
  transition?: TransitionConfig
  referenceLabel?: string
}

export interface SlideGroup {
  id: string
  label: string
  color: string
  slides: Slide[]
}

export interface ServiceCategory {
  id: string
  name: string
  order: number
}

export interface ServiceItem {
  id: string
  title: string
  /** References ServiceCategory.id (or legacy section string normalized on load) */
  section: string
  type: ServiceItemType
  accentColor: string
  arrangements: string[]
  activeArrangement: string
  groups: SlideGroup[]
}

export interface ServicePlan {
  id: string
  name: string
  dateLabel: string
  categories: ServiceCategory[]
  items: ServiceItem[]
}

export interface DisplayBounds {
  x: number
  y: number
  width: number
  height: number
}

export interface DisplayInfo {
  id: number
  label: string
  resolution: string
  width: number
  height: number
  scaleFactor: number
  bounds: DisplayBounds
  isPrimary: boolean
}

// --- Bible Types ---
export interface BibleTranslationMeta {
  id: string
  abbreviation: string
  name: string
  language: string
  source: 'bundled' | 'imported'
  filePath?: string
  bookCount: number
  verseCount: number
  isPublicDomain?: boolean
}

export interface BibleVerse {
  bookId: number
  chapter: number
  verse: number
  text: string
}

export type BibleCopyFormat = 'text-ref' | 'ref-text' | 'text-only' | 'numbered'
export type BibleSplitMode = 'per-verse' | 'single-slide' | 'max-lines'

export interface BibleRecentRef {
  translationId: string
  bookId: number
  chapter: number
  verseStart: number
  verseEnd: number
  label: string
  timestamp: number
}

export interface BibleConfig {
  activeTranslationId: string | null
  compareTranslationId: string | null
  copyFormat: BibleCopyFormat
  includeTranslationInSlide: boolean
  includeVerseNumbers: boolean
  splitMode: BibleSplitMode
  maxLinesPerSlide: number
  maxCharsPerSlide: number
  recentRefs: BibleRecentRef[]
}

export interface BibleSearchHit {
  bookId: number
  bookName: string
  chapter: number
  verse: number
  text: string
}

export type BibleLookupResult =
  | {
      kind: 'reference'
      bookId: number
      bookName: string
      chapter: number
      verseStart: number
      verseEnd: number
      label: string
      verses: BibleVerse[]
    }
  | {
      kind: 'keyword'
      query: string
      hits: BibleSearchHit[]
      suggestions: Array<{ id: number; name: string; abbr: string }>
    }
  | {
      kind: 'empty'
      reason?: string
    }

export interface BibleInsertPayload {
  targetMode: 'fill-empty' | 'append-slides' | 'new-item' | 'send-live'
  targetItemId?: string | null
  targetSlideId?: string | null
  targetSectionId?: string | null
  targetCategoryId?: string | null
  verses: BibleVerse[]
  referenceLabel: string
  translationAbbr: string
  splitMode: BibleSplitMode
  includeTranslationInSlide: boolean
  includeVerseNumbers: boolean
  maxLinesPerSlide?: number
  maxCharsPerSlide?: number
}

export interface BibleInsertResult {
  ok: boolean
  state?: AppState
  insertedCount?: number
  targetItemId?: string | null
  targetSlideId?: string | null
  error?: string
}

export interface BibleImportResult {
  ok: boolean
  canceled?: boolean
  translation?: BibleTranslationMeta
  error?: string
}

// --- Media & Backup Result Types ---
export interface ImportMediaResult {
  imported: MediaAsset[]
  rejectedFiles: string[]
  canceled?: boolean
}

export interface ImportSlideImagesResult {
  ok: boolean
  canceled?: boolean
  assets: SlideImageData[]
  rejectedFiles: string[]
  warnings: string[]
  error?: string
}

export interface ReplaceSlideImageParams {
  itemId: string
  sectionId: string
  slideId: string
  filePath?: string
}

export interface ReplaceSlideImageResult {
  ok: boolean
  canceled?: boolean
  state?: AppState
  asset?: SlideImageData
  warnings?: string[]
  error?: string
}

export interface PresentationEngineInfo {
  powerpoint: boolean
  libreoffice: boolean
}

export interface PresentationImportProgress {
  stage: string
  current: number
  total: number
  deckName: string
}

export interface ImportPresentationParams {
  filePath?: string
  targetMode: 'new-item' | 'new-section' | 'append-section'
  targetItemId?: string | null
  targetSectionId?: string | null
  targetCategoryId?: string | null
}

export interface ImportPresentationResult {
  ok: boolean
  canceled?: boolean
  state?: AppState
  deckName?: string
  engine?: 'powerpoint' | 'libreoffice' | 'pptx-xml'
  slideCount?: number
  warnings?: string[]
  targetItemId?: string | null
  error?: string
}

export interface DeleteMediaResult {
  ok: boolean
  state: AppState
  unlinkedCount: number
}

export interface DisplayConfigFile {
  outputs: Record<OutputKey, { displayId: number | null; enabled: boolean }>
  alwaysOnTop: boolean
}

export interface PresenterBackupFile {
  app: 'cali'
  schemaVersion: 1
  appVersion: string
  exportedAt: string
  data: {
    servicePlans: ServicePlan[]
    mediaLibrary: MediaAsset[]
    hiddenPresetIds?: string[]
    transitionConfig?: GlobalTransitionConfig
    bibleConfig?: BibleConfig
    displayConfig?: DisplayConfigFile
  }
}

export interface ExportBackupResult {
  ok: boolean
  canceled?: boolean
  filePath?: string
  counts?: { plans: number; items: number; media: number }
  error?: string
}

export interface BackupPreviewSummary {
  exportedAt: string
  appVersion: string
  schemaVersion: number
  planCount: number
  categoryCount: number
  itemCount: number
  mediaCount: number
  missingMediaCount: number
  missingSlideAssetCount?: number
  includesDisplayConfig: boolean
  includesTransitionConfig: boolean
  includesBibleConfig: boolean
}

export interface BackupPreviewResult {
  ok: boolean
  canceled?: boolean
  filePath?: string
  summary?: BackupPreviewSummary
  error?: string
}

export interface ImportBackupParams {
  filePath: string
  mode: 'merge' | 'replace'
  includeDisplayConfig: boolean
}

export interface ImportBackupResult {
  ok: boolean
  state?: AppState
  summary?: { mode: 'merge' | 'replace'; plansImported: number; itemsImported: number; mediaImported: number }
  error?: string
}

export interface AppState {
  activePlanId: string | null
  activeItemId: string | null
  activeMode: WorkspaceMode
  liveState: LiveState
  outputs: OutputsState
  servicePlans: ServicePlan[]
  mediaLibrary: MediaAsset[]
  hiddenPresetIds: string[]
  bibleConfig: BibleConfig
  bibleTranslations: BibleTranslationMeta[]
  displays: DisplayInfo[]
  alwaysOnTop: boolean
  platform: NodeJS.Platform
}

export interface IdentifyPayload {
  active: boolean
  outputKey: OutputKey
  displayId: number | null
  label: string
  resolution: string
}

export const IPC_CHANNELS = {
  GET_INITIAL_STATE: 'presenter:get-initial-state',
  GET_DISPLAYS: 'presenter:get-displays',
  LOAD_SERVICE_PLANS: 'presenter:load-service-plans',
  IMPORT_MEDIA_FILES: 'presenter:import-media-files',
  DELETE_MEDIA: 'presenter:delete-media',
  RESTORE_DEFAULT_PRESETS: 'presenter:restore-default-presets',
  // Slide Images & PowerPoint Import
  IMPORT_SLIDE_IMAGES: 'presenter:import-slide-images',
  REPLACE_SLIDE_IMAGE: 'presenter:replace-slide-image',
  IMPORT_PRESENTATION: 'presenter:import-presentation',
  CANCEL_PRESENTATION_IMPORT: 'presenter:cancel-presentation-import',
  DETECT_PRESENTATION_ENGINE: 'presenter:detect-presentation-engine',
  PRESENTATION_IMPORT_PROGRESS: 'presenter:presentation-import-progress',
  SET_ACTIVE_PLAN: 'presenter:set-active-plan',
  SET_ACTIVE_ITEM: 'presenter:set-active-item',
  SET_ACTIVE_MODE: 'presenter:set-active-mode',
  TRIGGER_MEDIA_LAYER: 'presenter:trigger-media-layer',
  TRIGGER_LYRIC_SLIDE: 'presenter:trigger-lyric-slide',
  CLEAR_LAYER: 'presenter:clear-layer',
  STEP_SLIDE: 'presenter:step-slide',
  SET_STREAM_STYLE: 'presenter:set-stream-style',
  SET_STREAM_BG_MODE: 'presenter:set-stream-bg-mode',
  TOGGLE_OUTPUT_FREEZE: 'presenter:toggle-output-freeze',
  SET_OUTPUT_ENABLED: 'presenter:set-output-enabled',
  SET_OUTPUT_BLACKOUT: 'presenter:set-output-blackout',
  SET_OUTPUT_HIDDEN: 'presenter:set-output-hidden',
  ASSIGN_OUTPUT_DISPLAY: 'presenter:assign-output-display',
  SET_ALWAYS_ON_TOP: 'presenter:set-always-on-top',
  IDENTIFY_DISPLAYS: 'presenter:identify-displays',
  SAVE_SERVICE_PLANS: 'presenter:save-service-plans',
  SAVE_TRANSITION_CONFIG: 'presenter:save-transition-config',
  SET_STAGE_MESSAGE: 'presenter:set-stage-message',
  TOGGLE_PROPS: 'presenter:toggle-props',
  SET_VIDEO_AUDIO: 'presenter:set-video-audio',
  SET_MEDIA_AUDIO_MUTED: 'presenter:set-media-audio-muted',
  TRANSCODE_MEDIA: 'presenter:transcode-media',
  // Backup & Factory Reset
  EXPORT_BACKUP: 'presenter:export-backup',
  PREVIEW_BACKUP_IMPORT: 'presenter:preview-backup-import',
  APPLY_BACKUP_IMPORT: 'presenter:apply-backup-import',
  RESET_ALL_DATA: 'presenter:reset-all-data',
  // Bible
  BIBLE_LIST_TRANSLATIONS: 'presenter:bible-list-translations',
  BIBLE_GET_CHAPTER: 'presenter:bible-get-chapter',
  BIBLE_LOOKUP: 'presenter:bible-lookup',
  BIBLE_IMPORT_TRANSLATION: 'presenter:bible-import-translation',
  BIBLE_DELETE_TRANSLATION: 'presenter:bible-delete-translation',
  BIBLE_SAVE_CONFIG: 'presenter:bible-save-config',
  BIBLE_COPY_TEXT: 'presenter:bible-copy-text',
  BIBLE_INSERT_TO_SLIDE: 'presenter:bible-insert-to-slide',
  // Window controls
  WINDOW_CONTROL: 'presenter:window-control',
  // Broadcast events (main -> renderer)
  STATE_UPDATED: 'presenter:state-updated',
  DISPLAYS_CHANGED: 'presenter:displays-changed',
  IDENTIFY_TOGGLE: 'presenter:identify-toggle'
} as const

export interface PresenterAPI {
  platform: NodeJS.Platform
  getInitialState: () => Promise<AppState>
  getDisplays: () => Promise<DisplayInfo[]>
  loadServicePlans: () => Promise<ServicePlan[]>
  importMediaFiles: () => Promise<ImportMediaResult>
  deleteMedia: (mediaId: string) => Promise<DeleteMediaResult>
  restoreDefaultPresets: () => Promise<AppState>

  importSlideImages: (params?: { filePaths?: string[] }) => Promise<ImportSlideImagesResult>
  replaceSlideImage: (params: ReplaceSlideImageParams) => Promise<ReplaceSlideImageResult>
  importPresentation: (params: ImportPresentationParams) => Promise<ImportPresentationResult>
  cancelPresentationImport: () => Promise<{ ok: boolean }>
  detectPresentationEngine: () => Promise<PresentationEngineInfo>
  getPathForFile: (file: File) => string
  onPresentationImportProgress: (callback: (progress: PresentationImportProgress) => void) => () => void

  setActivePlan: (planId: string | null) => Promise<AppState>
  setActiveItem: (itemId: string | null) => Promise<AppState>
  setActiveMode: (mode: WorkspaceMode) => Promise<AppState>
  triggerMediaLayer: (mediaItem: MediaAsset) => Promise<AppState>
  triggerLyricSlide: (itemId: string, slideId: string) => Promise<AppState>
  clearLayer: (target: ClearTarget) => Promise<AppState>
  stepSlide: (direction: StepDirection) => Promise<AppState>
  setStreamStyle: (style: StreamStyle) => Promise<AppState>
  setStreamBgMode: (mode: StreamBgMode) => Promise<AppState>
  toggleOutputFreeze: (outputKey: OutputKey) => Promise<AppState>
  setOutputEnabled: (outputKey: OutputKey, enabled: boolean) => Promise<AppState>
  setOutputBlackout: (outputKey: OutputKey | 'all', blackout: boolean) => Promise<AppState>
  setOutputHidden: (outputKey: OutputKey | 'all', hidden: boolean) => Promise<AppState>
  assignOutputDisplay: (outputKey: OutputKey, displayId: number | null) => Promise<AppState>
  setAlwaysOnTop: (enabled: boolean) => Promise<AppState>
  identifyDisplays: () => Promise<void>
  saveServicePlans: (plans: ServicePlan[]) => Promise<AppState>
  saveTransitionConfig: (config: GlobalTransitionConfig) => Promise<AppState>
  setStageMessage: (message: string | null) => Promise<AppState>
  toggleProps: () => Promise<AppState>
  setVideoAudio: (partial: Partial<VideoAudioState>) => Promise<AppState>
  setMediaAudioMuted: (mediaId: string, audioMuted: boolean) => Promise<AppState>
  transcodeMedia: (mediaId: string) => Promise<TranscodeMediaResult>

  exportBackup: () => Promise<ExportBackupResult>
  previewBackupImport: () => Promise<BackupPreviewResult>
  applyBackupImport: (params: ImportBackupParams) => Promise<ImportBackupResult>
  resetAllData: () => Promise<AppState>

  bibleListTranslations: () => Promise<BibleTranslationMeta[]>
  bibleGetChapter: (translationId: string, bookId: number, chapter: number) => Promise<BibleVerse[]>
  bibleLookup: (translationId: string, query: string) => Promise<BibleLookupResult>
  bibleImportTranslation: () => Promise<BibleImportResult>
  bibleDeleteTranslation: (translationId: string) => Promise<{ ok: boolean; state: AppState; error?: string }>
  bibleSaveConfig: (partial: Partial<BibleConfig>) => Promise<AppState>
  bibleCopyText: (text: string) => Promise<{ ok: boolean }>
  bibleInsertToSlide: (payload: BibleInsertPayload) => Promise<BibleInsertResult>

  windowControl: (action: 'minimize' | 'maximize' | 'close') => void

  onStateUpdate: (callback: (state: AppState) => void) => () => void
  onDisplaysChanged: (callback: (displays: DisplayInfo[]) => void) => () => void
  onIdentifyToggle: (callback: (payload: IdentifyPayload) => void) => () => void
}
