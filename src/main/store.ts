import { app } from 'electron'
import {
  promises as fs,
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
  rmSync
} from 'fs'
import { join } from 'path'
import type {
  BibleConfig,
  DisplayConfigFile,
  GlobalTransitionConfig,
  MediaAsset,
  ServicePlan
} from '../shared/types'
import {
  DEFAULT_BIBLE_CONFIG,
  DEFAULT_MEDIA_LIBRARY,
  normalizeServicePlan
} from '../shared/defaultData'
import { DEFAULT_GLOBAL_TRANSITIONS, clampTransitionConfig } from '../shared/transitions'

const PLANS_FILE = 'service-plans.json'
const MEDIA_FILE = 'media-library.json'
const HIDDEN_PRESETS_FILE = 'hidden-presets.json'
const DISPLAY_CONFIG_FILE = 'display-config.json'
const TRANSITION_CONFIG_FILE = 'transition-config.json'
const BIBLE_CONFIG_FILE = 'bible-config.json'

export function getUserDataDir(): string {
  const dir = app.getPath('userData')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function getImportedBiblesDir(): string {
  const dir = join(getUserDataDir(), 'bibles')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

function readJsonSync<T>(filename: string, fallback: T): T {
  const fullPath = join(getUserDataDir(), filename)
  try {
    if (!existsSync(fullPath)) return fallback
    const raw = readFileSync(fullPath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function writeJsonAtomic<T>(filename: string, data: T): Promise<void> {
  const dir = getUserDataDir()
  const fullPath = join(dir, filename)
  const tmpPath = join(dir, `.${filename}.${process.pid}.${Date.now()}.tmp`)
  await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
  await fs.rename(tmpPath, fullPath)
}

export async function writeFileAtomicAbs(absPath: string, content: string): Promise<void> {
  const tmpPath = `${absPath}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(tmpPath, content, 'utf-8')
  await fs.rename(tmpPath, absPath)
}

export function loadServicePlansSync(): ServicePlan[] {
  const stored = readJsonSync<unknown>(PLANS_FILE, [])
  if (!Array.isArray(stored)) return []
  return stored
    .filter((p): p is ServicePlan => Boolean(p && typeof p === 'object' && 'id' in p))
    .map((p) => normalizeServicePlan(p))
}

export async function saveServicePlans(plans: ServicePlan[]): Promise<void> {
  await writeJsonAtomic(PLANS_FILE, plans)
}

export function loadHiddenPresetIdsSync(): string[] {
  const stored = readJsonSync<unknown>(HIDDEN_PRESETS_FILE, [])
  if (!Array.isArray(stored)) return []
  return stored.filter((id): id is string => typeof id === 'string')
}

export async function saveHiddenPresetIds(ids: string[]): Promise<void> {
  await writeJsonAtomic(HIDDEN_PRESETS_FILE, ids)
}

export function loadMediaLibrarySync(hiddenPresetIds: string[] = []): MediaAsset[] {
  const stored = readJsonSync<unknown>(MEDIA_FILE, [])
  const hiddenSet = new Set(hiddenPresetIds)
  const presetIds = new Set(DEFAULT_MEDIA_LIBRARY.map((p) => p.id))

  const visiblePresets = structuredClone(DEFAULT_MEDIA_LIBRARY).filter(
    (p) => !hiddenSet.has(p.id)
  )

  if (!Array.isArray(stored)) {
    return visiblePresets
  }

  // Filter out old static 'image' entries that are not gifs? Keep valid entries cleanly while classifying gif/video
  const userAssets: MediaAsset[] = []
  for (const item of stored) {
    if (!item || typeof item !== 'object' || !('id' in item)) continue
    const candidate = item as MediaAsset
    if (presetIds.has(candidate.id)) continue
    if (candidate.type === 'gradient') continue
    userAssets.push(candidate)
  }

  return [...visiblePresets, ...userAssets]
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

export function loadTransitionConfigSync(): GlobalTransitionConfig {
  const stored = readJsonSync<Partial<GlobalTransitionConfig>>(
    TRANSITION_CONFIG_FILE,
    DEFAULT_GLOBAL_TRANSITIONS
  )
  return {
    slide: clampTransitionConfig(stored.slide, DEFAULT_GLOBAL_TRANSITIONS.slide),
    media: clampTransitionConfig(stored.media, DEFAULT_GLOBAL_TRANSITIONS.media)
  }
}

export async function saveTransitionConfig(config: GlobalTransitionConfig): Promise<void> {
  await writeJsonAtomic(TRANSITION_CONFIG_FILE, config)
}

export function loadBibleConfigSync(): BibleConfig {
  const stored = readJsonSync<Partial<BibleConfig>>(BIBLE_CONFIG_FILE, DEFAULT_BIBLE_CONFIG)
  return {
    activeTranslationId: typeof stored.activeTranslationId === 'string' ? stored.activeTranslationId : null,
    compareTranslationId: typeof stored.compareTranslationId === 'string' ? stored.compareTranslationId : null,
    copyFormat:
      stored.copyFormat === 'text-ref' ||
      stored.copyFormat === 'ref-text' ||
      stored.copyFormat === 'text-only' ||
      stored.copyFormat === 'numbered'
        ? stored.copyFormat
        : DEFAULT_BIBLE_CONFIG.copyFormat,
    includeTranslationInSlide: stored.includeTranslationInSlide ?? DEFAULT_BIBLE_CONFIG.includeTranslationInSlide,
    includeVerseNumbers: stored.includeVerseNumbers ?? DEFAULT_BIBLE_CONFIG.includeVerseNumbers,
    splitMode:
      stored.splitMode === 'per-verse' ||
      stored.splitMode === 'single-slide' ||
      stored.splitMode === 'max-lines'
        ? stored.splitMode
        : DEFAULT_BIBLE_CONFIG.splitMode,
    maxLinesPerSlide:
      typeof stored.maxLinesPerSlide === 'number' && stored.maxLinesPerSlide >= 1 && stored.maxLinesPerSlide <= 8
        ? Math.round(stored.maxLinesPerSlide)
        : DEFAULT_BIBLE_CONFIG.maxLinesPerSlide,
    maxCharsPerSlide:
      typeof stored.maxCharsPerSlide === 'number' && stored.maxCharsPerSlide >= 60 && stored.maxCharsPerSlide <= 500
        ? Math.round(stored.maxCharsPerSlide)
        : DEFAULT_BIBLE_CONFIG.maxCharsPerSlide,
    recentRefs: Array.isArray(stored.recentRefs) ? stored.recentRefs.slice(0, 15) : []
  }
}

export async function saveBibleConfig(config: BibleConfig): Promise<void> {
  await writeJsonAtomic(BIBLE_CONFIG_FILE, config)
}

export function writeJsonAtomicSync<T>(filename: string, data: T): void {
  const dir = getUserDataDir()
  const fullPath = join(dir, filename)
  const tmpPath = join(dir, `.${filename}.${process.pid}.${Date.now()}.tmp`)
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8')
  renameSync(tmpPath, fullPath)
}

/**
 * Deletes persisted studio JSON files and imported userData/bibles/ for Factory Reset.
 */
export function wipeAllPersistedFilesSync(): void {
  const dir = getUserDataDir()
  const files = [
    PLANS_FILE,
    MEDIA_FILE,
    HIDDEN_PRESETS_FILE,
    DISPLAY_CONFIG_FILE,
    TRANSITION_CONFIG_FILE,
    BIBLE_CONFIG_FILE
  ]
  for (const file of files) {
    const full = join(dir, file)
    if (existsSync(full)) {
      rmSync(full, { force: true })
    }
  }
  const biblesDir = join(dir, 'bibles')
  if (existsSync(biblesDir)) {
    rmSync(biblesDir, { recursive: true, force: true })
  }
  const slideAssetsDir = join(dir, 'slide-assets')
  if (existsSync(slideAssetsDir)) {
    rmSync(slideAssetsDir, { recursive: true, force: true })
  }
  const importedPresentationsDir = join(dir, 'imported-presentations')
  if (existsSync(importedPresentationsDir)) {
    rmSync(importedPresentationsDir, { recursive: true, force: true })
  }
  const mediaCacheDir = join(dir, 'media-cache')
  if (existsSync(mediaCacheDir)) {
    rmSync(mediaCacheDir, { recursive: true, force: true })
  }
}
