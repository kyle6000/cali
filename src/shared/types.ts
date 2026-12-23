export type WorkspaceMode = 'show' | 'edit' | 'reflow' | 'media'
export type OutputKey = 'main' | 'stream' | 'stage'
export type StreamStyle = 'fullscreen' | 'lower-third'
export type StreamBgMode = 'solid' | 'chroma' | 'transparent'
export type ClearTarget = 'all' | 'slide' | 'media' | 'audio'
export type StepDirection = 'next' | 'prev'
export type MediaType = 'gradient' | 'video' | 'image'
export type ServiceSectionKey = 'pre-service' | 'worship' | 'message' | 'closing'
export type SlideKind = 'media' | 'lyric' | 'blank'
export type ServiceItemType = 'song' | 'announcement' | 'countdown' | 'media' | 'sermon' | 'scripture' | 'transition'

export interface MediaAsset {
  id: string
  name: string
  type: MediaType
  /** For built-in gradients, this is a preset key; for local files, a media:// URL */
  src: string
  preset?: string
  loop: boolean
  muted: boolean
  durationLabel?: string
  addedAt?: string
}

export interface BackgroundLayerState {
  mediaId: string | null
  type: MediaType
  src: string
  preset?: string
  loop: boolean
  muted: boolean
  label?: string
}

export interface LyricLayerState {
  itemId: string | null
  slideId: string | null
  lines: string[]
  groupLabel?: string
  groupColor?: string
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
  propsVisible: boolean
  stageMessage: string | null
  streamStyle: StreamStyle
  streamBgMode: StreamBgMode
  clearFlags: ClearFlags
  revision: number
}

export interface OutputConfig {
  enabled: boolean
  displayId: number | null
  frozen: boolean
  identifyActive: boolean
}

export type OutputsState = Record<OutputKey, OutputConfig>

export interface Slide {
  id: string
  kind: SlideKind
  index: number
  lines: string[]
  mediaId?: string
  label?: string
  cue?: string
}

export interface SlideGroup {
  id: string
  label: string
  color: string
  slides: Slide[]
}

export interface ServiceItem {
  id: string
  title: string
  section: ServiceSectionKey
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

export interface AppState {
  activePlanId: string
  activeItemId: string
  activeMode: WorkspaceMode
  liveState: LiveState
  outputs: OutputsState
  servicePlans: ServicePlan[]
  mediaLibrary: MediaAsset[]
  displays: DisplayInfo[]
  alwaysOnTop: boolean
}

export interface IdentifyPayload {
  active: boolean
  outputKey: OutputKey
  displayId: number | null
  label: string
  resolution: string
}

export interface DisplayConfigFile {
  outputs: Record<OutputKey, { displayId: number | null; enabled: boolean }>
  alwaysOnTop: boolean
}

export const IPC_CHANNELS = {
  GET_INITIAL_STATE: 'presenter:get-initial-state',
  GET_DISPLAYS: 'presenter:get-displays',
  LOAD_SERVICE_PLANS: 'presenter:load-service-plans',
  IMPORT_MEDIA_FILES: 'presenter:import-media-files',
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
  ASSIGN_OUTPUT_DISPLAY: 'presenter:assign-output-display',
  SET_ALWAYS_ON_TOP: 'presenter:set-always-on-top',
  IDENTIFY_DISPLAYS: 'presenter:identify-displays',
  SAVE_SERVICE_PLANS: 'presenter:save-service-plans',
  SET_STAGE_MESSAGE: 'presenter:set-stage-message',
  TOGGLE_PROPS: 'presenter:toggle-props',
  WINDOW_CONTROL: 'presenter:window-control',
  // Broadcast events (main -> renderer)
  STATE_UPDATED: 'presenter:state-updated',
  DISPLAYS_CHANGED: 'presenter:displays-changed',
  IDENTIFY_TOGGLE: 'presenter:identify-toggle'
} as const

export interface PresenterAPI {
  getInitialState: () => Promise<AppState>
  getDisplays: () => Promise<DisplayInfo[]>
  loadServicePlans: () => Promise<ServicePlan[]>
  importMediaFiles: () => Promise<MediaAsset[]>

  setActivePlan: (planId: string) => Promise<AppState>
  setActiveItem: (itemId: string) => Promise<AppState>
  setActiveMode: (mode: WorkspaceMode) => Promise<AppState>
  triggerMediaLayer: (mediaItem: MediaAsset) => Promise<AppState>
  triggerLyricSlide: (itemId: string, slideId: string) => Promise<AppState>
  clearLayer: (target: ClearTarget) => Promise<AppState>
  stepSlide: (direction: StepDirection) => Promise<AppState>
  setStreamStyle: (style: StreamStyle) => Promise<AppState>
  setStreamBgMode: (mode: StreamBgMode) => Promise<AppState>
  toggleOutputFreeze: (outputKey: OutputKey) => Promise<AppState>
  setOutputEnabled: (outputKey: OutputKey, enabled: boolean) => Promise<AppState>
  assignOutputDisplay: (outputKey: OutputKey, displayId: number | null) => Promise<AppState>
  setAlwaysOnTop: (enabled: boolean) => Promise<AppState>
  identifyDisplays: () => Promise<void>
  saveServicePlans: (plans: ServicePlan[]) => Promise<AppState>
  setStageMessage: (message: string | null) => Promise<AppState>
  toggleProps: () => Promise<AppState>
  windowControl: (action: 'minimize' | 'maximize' | 'close') => void

  onStateUpdate: (callback: (state: AppState) => void) => () => void
  onDisplaysChanged: (callback: (displays: DisplayInfo[]) => void) => () => void
  onIdentifyToggle: (callback: (payload: IdentifyPayload) => void) => () => void
}
