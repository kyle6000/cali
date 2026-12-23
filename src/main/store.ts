import { app } from 'electron'
import { promises as fs, existsSync, readFileSync, writeFileSync, renameSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { DisplayConfigFile, MediaAsset, ServicePlan } from '../shared/types'
import { DEFAULT_MEDIA_LIBRARY, DEFAULT_SERVICE_PLANS } from '../shared/defaultData'

const PLANS_FILE = 'service-plans.json'
const MEDIA_FILE = 'media-library.json'
const DISPLAY_CONFIG_FILE = 'display-config.json'

function getDataDir(): string {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

function readJsonSync<T>(filename: string, fallback: T): T {
  const fullPath = join(getDataDir(), filename)
  try {
    if (!existsSync(fullPath)) return fallback
    const raw = readFileSync(fullPath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJsonAtomicSync<T>(filename: string, data: T): void {
  const dir = getDataDir()
  const fullPath = join(dir, filename)
  const tmpPath = join(dir, `.${filename}.${process.pid}.${Date.now()}.tmp`)
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
  renameSync(tmpPath, fullPath)
}

export async function writeJsonAtomic<T>(filename: string, data: T): Promise<void> {
  const dir = getDataDir()
  const fullPath = join(dir, filename)
  const tmpPath = join(dir, `.${filename}.${process.pid}.${Date.now()}.tmp`)
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
  await fs.rename(tmpPath, fullPath)
}

export function loadServicePlansSync(): ServicePlan[] {
  const stored = readJsonSync<ServicePlan[]>(PLANS_FILE, [])
  if (Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  writeJsonAtomicSync(PLANS_FILE, DEFAULT_SERVICE_PLANS)
  return structuredClone(DEFAULT_SERVICE_PLANS)
}

export async function saveServicePlans(plans: ServicePlan[]): Promise<void> {
  await writeJsonAtomic(PLANS_FILE, plans)
}

export function loadMediaLibrarySync(): MediaAsset[] {
  const stored = readJsonSync<MediaAsset[]>(MEDIA_FILE, [])
  if (Array.isArray(stored) && stored.length > 0) {
    // Ensure built-in presets always exist at the front
    const presetIds = new Set(DEFAULT_MEDIA_LIBRARY.map((p) => p.id))
    const userAssets = stored.filter((a) => !presetIds.has(a.id))
    return [...structuredClone(DEFAULT_MEDIA_LIBRARY), ...userAssets]
  }
  writeJsonAtomicSync(MEDIA_FILE, DEFAULT_MEDIA_LIBRARY)
  return structuredClone(DEFAULT_MEDIA_LIBRARY)
}

export async function saveMediaLibrary(library: MediaAsset[]): Promise<void> {
  await writeJsonAtomic(MEDIA_FILE, library)
}

const DEFAULT_DISPLAY_CONFIG: DisplayConfigFile = {
  outputs: {
    main: { displayId: null, enabled: false },
    stream: { displayId: null, enabled: false },
    stage: { displayId: null, enabled: false }
  },
  alwaysOnTop: true
}

export function loadDisplayConfigSync(): DisplayConfigFile {
  const stored = readJsonSync<Partial<DisplayConfigFile>>(DISPLAY_CONFIG_FILE, DEFAULT_DISPLAY_CONFIG)
  return {
    outputs: {
      main: stored.outputs?.main ?? { displayId: null, enabled: false },
      stream: stored.outputs?.stream ?? { displayId: null, enabled: false },
      stage: stored.outputs?.stage ?? { displayId: null, enabled: false }
    },
    alwaysOnTop: stored.alwaysOnTop ?? true
  }
}

export async function saveDisplayConfig(config: DisplayConfigFile): Promise<void> {
  await writeJsonAtomic(DISPLAY_CONFIG_FILE, config)
}
