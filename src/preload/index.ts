import { contextBridge, ipcRenderer } from 'electron'
import type {
  AppState,
  ClearTarget,
  DisplayInfo,
  IdentifyPayload,
  MediaAsset,
  OutputKey,
  PresenterAPI,
  ServicePlan,
  StepDirection,
  StreamBgMode,
  StreamStyle,
  WorkspaceMode
} from '../shared/types'
import { IPC_CHANNELS } from '../shared/types'

const api: PresenterAPI = {
  getInitialState: () => ipcRenderer.invoke(IPC_CHANNELS.GET_INITIAL_STATE) as Promise<AppState>,
  getDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.GET_DISPLAYS) as Promise<DisplayInfo[]>,
  loadServicePlans: () => ipcRenderer.invoke(IPC_CHANNELS.LOAD_SERVICE_PLANS) as Promise<ServicePlan[]>,
  importMediaFiles: () => ipcRenderer.invoke(IPC_CHANNELS.IMPORT_MEDIA_FILES) as Promise<MediaAsset[]>,

  setActivePlan: (planId: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_ACTIVE_PLAN, planId) as Promise<AppState>,
  setActiveItem: (itemId: string) =>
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
  assignOutputDisplay: (outputKey: OutputKey, displayId: number | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.ASSIGN_OUTPUT_DISPLAY, outputKey, displayId) as Promise<AppState>,
  setAlwaysOnTop: (enabled: boolean) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_ALWAYS_ON_TOP, enabled) as Promise<AppState>,
  identifyDisplays: () => ipcRenderer.invoke(IPC_CHANNELS.IDENTIFY_DISPLAYS) as Promise<void>,
  saveServicePlans: (plans: ServicePlan[]) =>
    ipcRenderer.invoke(IPC_CHANNELS.SAVE_SERVICE_PLANS, plans) as Promise<AppState>,
  setStageMessage: (message: string | null) =>
    ipcRenderer.invoke(IPC_CHANNELS.SET_STAGE_MESSAGE, message) as Promise<AppState>,
  toggleProps: () => ipcRenderer.invoke(IPC_CHANNELS.TOGGLE_PROPS) as Promise<AppState>,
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
