import type {
  AppState,
  BackgroundLayerState,
  BibleConfig,
  BibleTranslationMeta,
  DisplayInfo,
  GlobalTransitionConfig,
  LiveState,
  MediaAsset,
  NextSlidePreview,
  ServicePlan,
  Slide,
  SlideTextStyle
} from './types'
import { DEFAULT_SLIDE_STYLE } from './types'
import { DEFAULT_GLOBAL_TRANSITIONS } from './transitions'

export const GROUP_COLORS = {
  intro: '#06B6D4', // Teal / Cyan
  verse: '#3B82F6', // Sky Blue
  preChorus: '#F59E0B', // Amber
  chorus: '#EF4444', // Coral-Red
  bridge: '#8B5CF6', // Violet
  tag: '#22C55E', // Emerald
  outro: '#10B981', // Emerald Green
  scripture: '#6366F1' // Indigo
} as const

export interface SectionPreset {
  id: string
  label: string
  color: string
  autoNumber?: boolean
}

export const SECTION_PRESETS: SectionPreset[] = [
  { id: 'intro', label: 'INTRO', color: GROUP_COLORS.intro },
  { id: 'verse', label: 'VERSE', color: GROUP_COLORS.verse, autoNumber: true },
  { id: 'pre-chorus', label: 'PRE-CHORUS', color: GROUP_COLORS.preChorus },
  { id: 'chorus', label: 'CHORUS', color: GROUP_COLORS.chorus },
  { id: 'bridge', label: 'BRIDGE', color: GROUP_COLORS.bridge },
  { id: 'tag', label: 'TAG', color: GROUP_COLORS.tag },
  { id: 'outro', label: 'OUTRO', color: GROUP_COLORS.outro },
  { id: 'scripture', label: 'SCRIPTURE', color: GROUP_COLORS.scripture }
]

export const CATEGORY_PRESETS = ['Pre-Service', 'Worship Set', 'Message', 'Closing'] as const

export const ITEM_ACCENT_COLORS = [
  { id: 'teal', label: 'Teal', hex: '#06B6D4' },
  { id: 'blue', label: 'Sky Blue', hex: '#3B82F6' },
  { id: 'red', label: 'Coral Red', hex: '#EF4444' },
  { id: 'emerald', label: 'Emerald', hex: '#22C55E' },
  { id: 'amber', label: 'Amber', hex: '#F59E0B' },
  { id: 'violet', label: 'Violet', hex: '#8B5CF6' }
] as const

export const DEFAULT_MEDIA_LIBRARY: MediaAsset[] = [
  {
    id: 'preset-aurora-spectrum',
    name: 'Aurora Spectrum',
    type: 'gradient',
    src: 'aurora-spectrum',
    preset: 'aurora-spectrum',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-indigo-horizon',
    name: 'Indigo Horizon',
    type: 'gradient',
    src: 'indigo-horizon',
    preset: 'indigo-horizon',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-ember-glow',
    name: 'Ember Glow',
    type: 'gradient',
    src: 'ember-glow',
    preset: 'ember-glow',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-emerald-mist',
    name: 'Emerald Mist',
    type: 'gradient',
    src: 'emerald-mist',
    preset: 'emerald-mist',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-midnight-beams',
    name: 'Midnight Beams',
    type: 'gradient',
    src: 'midnight-beams',
    preset: 'midnight-beams',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  },
  {
    id: 'preset-velvet-dusk',
    name: 'Velvet Dusk',
    type: 'gradient',
    src: 'velvet-dusk',
    preset: 'velvet-dusk',
    loop: true,
    muted: true,
    durationLabel: 'LOOP'
  }
]

export const DEFAULT_BIBLE_CONFIG: BibleConfig = {
  activeTranslationId: null,
  compareTranslationId: null,
  copyFormat: 'text-ref',
  includeTranslationInSlide: true,
  includeVerseNumbers: false,
  splitMode: 'max-lines',
  maxLinesPerSlide: 4,
  maxCharsPerSlide: 180,
  recentRefs: []
}

export function normalizeSlideStyle(style?: Partial<SlideTextStyle>): SlideTextStyle {
  return {
    fontFamily: style?.fontFamily || DEFAULT_SLIDE_STYLE.fontFamily,
    fontSize:
      typeof style?.fontSize === 'number' && Number.isFinite(style.fontSize)
        ? Math.max(24, Math.min(112, Math.round(style.fontSize)))
        : DEFAULT_SLIDE_STYLE.fontSize,
    textAlign:
      style?.textAlign === 'left' || style?.textAlign === 'center' || style?.textAlign === 'right'
        ? style.textAlign
        : DEFAULT_SLIDE_STYLE.textAlign,
    verticalAlign:
      style?.verticalAlign === 'top' || style?.verticalAlign === 'middle' || style?.verticalAlign === 'bottom'
        ? style.verticalAlign
        : DEFAULT_SLIDE_STYLE.verticalAlign
  }
}

export function createEmptyLiveState(
  transitionConfig: GlobalTransitionConfig = DEFAULT_GLOBAL_TRANSITIONS
): LiveState {
  return {
    backgroundLayer: {
      mediaId: null,
      type: 'gradient',
      src: '',
      loop: false,
      muted: true,
      label: 'None',
      triggerId: 0
    },
    lyricLayer: {
      itemId: null,
      slideId: null,
      lines: [],
      style: { ...DEFAULT_SLIDE_STYLE },
      triggerId: 0
    },
    nextSlideLines: [],
    nextSlidePreview: null,
    propsVisible: false,
    stageMessage: null,
    streamStyle: 'fullscreen',
    streamBgMode: 'solid',
    transitionConfig: structuredClone(transitionConfig),
    clearFlags: {
      mediaCleared: true,
      slideCleared: true,
      audioCleared: true
    },
    videoAudio: {
      enabled: true,
      muted: false,
      volume: 0.85,
      paused: false
    },
    revision: 0
  }
}

export function createInitialAppState(
  servicePlans: ServicePlan[] = [],
  mediaLibrary: MediaAsset[] = [],
  displays: DisplayInfo[] = [],
  options?: {
    hiddenPresetIds?: string[]
    transitionConfig?: GlobalTransitionConfig
    bibleConfig?: BibleConfig
    bibleTranslations?: BibleTranslationMeta[]
    platform?: NodeJS.Platform
  }
): AppState {
  const firstPlan = servicePlans[0] ?? null
  const firstItem = firstPlan?.items[0] ?? null
  const transitionConfig = options?.transitionConfig ?? DEFAULT_GLOBAL_TRANSITIONS

  return {
    activePlanId: firstPlan?.id ?? null,
    activeItemId: firstItem?.id ?? null,
    activeMode: 'show',
    liveState: createEmptyLiveState(transitionConfig),
    outputs: {
      main: { enabled: false, displayId: null, frozen: false, blackout: false, hidden: false, identifyActive: false },
      stream: { enabled: false, displayId: null, frozen: false, blackout: false, hidden: false, identifyActive: false },
      stage: { enabled: false, displayId: null, frozen: false, blackout: false, hidden: false, identifyActive: false }
    },
    servicePlans,
    mediaLibrary,
    hiddenPresetIds: options?.hiddenPresetIds ?? [],
    bibleConfig: options?.bibleConfig ?? structuredClone(DEFAULT_BIBLE_CONFIG),
    bibleTranslations: options?.bibleTranslations ?? [],
    displays,
    alwaysOnTop: true,
    platform: options?.platform ?? 'win32'
  }
}

export function resolveSlideBackgroundLayer(
  slide: Slide,
  mediaLibrary: MediaAsset[],
  fallbackBg: BackgroundLayerState | null
): { layer: BackgroundLayerState | null; label?: string } {
  const bgCfg = slide.background
  if (!bgCfg || bgCfg.action === 'inherit') {
    if (!fallbackBg) return { layer: null }
    const dim =
      typeof bgCfg?.dimOpacity === 'number'
        ? Math.max(0, Math.min(85, bgCfg.dimOpacity))
        : fallbackBg.dimOpacity
    return {
      layer: { ...fallbackBg, dimOpacity: dim },
      label: fallbackBg.label
    }
  }
  if (bgCfg.action === 'clear') {
    return { layer: null, label: 'No BG' }
  }
  if (bgCfg.action === 'set' && bgCfg.mediaId) {
    const asset = mediaLibrary.find((m) => m.id === bgCfg.mediaId)
    const dimOpacity =
      typeof bgCfg.dimOpacity === 'number' ? Math.max(0, Math.min(85, bgCfg.dimOpacity)) : 25
    if (!asset) {
      return { layer: null, label: 'Missing media' }
    }
    return {
      layer: {
        mediaId: asset.id,
        type: asset.type,
        src: asset.src,
        preset: asset.preset,
        loop: asset.loop,
        muted: asset.muted,
        label: asset.name,
        dimOpacity,
        triggerId: 0
      },
      label: asset.name
    }
  }
  return { layer: fallbackBg }
}

export function isPresentableSlide(slide: Slide): boolean {
  if (slide.kind === 'image') return Boolean(slide.imageData)
  if (slide.kind === 'lyric') return slide.lines.some((l) => l.trim().length > 0)
  return false
}

export function computeNextSlidePreview(
  plans: ServicePlan[],
  activePlanId: string | null,
  itemId: string | null,
  currentSlideId: string | null,
  options?: {
    mediaLibrary?: MediaAsset[]
    currentBackgroundLayer?: BackgroundLayerState | null
  }
): NextSlidePreview | null {
  if (!activePlanId || !itemId || !currentSlideId) return null
  const plan = plans.find((p) => p.id === activePlanId)
  const item = plan?.items.find((i) => i.id === itemId)
  if (!item) return null

  const allSlides = item.groups.flatMap((g) => g.slides.map((s) => ({ slide: s, group: g })))
  const presentableIndices: number[] = []
  allSlides.forEach((entry, idx) => {
    if (isPresentableSlide(entry.slide)) {
      presentableIndices.push(idx)
    }
  })

  const currentAllIdx = allSlides.findIndex((entry) => entry.slide.id === currentSlideId)
  if (currentAllIdx === -1) return null

  const nextAllIdx = presentableIndices.find((idx) => idx > currentAllIdx)
  if (nextAllIdx === undefined) {
    return {
      itemId: item.id,
      slideId: null,
      lines: [],
      imageData: null,
      backgroundLayer: null,
      style: { ...DEFAULT_SLIDE_STYLE },
      isEndOfItem: true
    }
  }

  const next = allSlides[nextAllIdx]
  const mediaLibrary = options?.mediaLibrary ?? []
  // Check for intervening standalone media cue slide between current and next
  let fallbackBg: BackgroundLayerState | null = options?.currentBackgroundLayer ?? null
  for (let i = currentAllIdx + 1; i < nextAllIdx; i++) {
    const mid = allSlides[i].slide
    if (mid.kind === 'media' && mid.mediaId) {
      const cueAsset = mediaLibrary.find((m) => m.id === mid.mediaId)
      if (cueAsset) {
        fallbackBg = {
          mediaId: cueAsset.id,
          type: cueAsset.type,
          src: cueAsset.src,
          preset: cueAsset.preset,
          loop: cueAsset.loop,
          muted: cueAsset.muted,
          label: cueAsset.name,
          dimOpacity: fallbackBg?.dimOpacity ?? 25,
          triggerId: 0
        }
      }
    }
  }

  const resolvedBg = resolveSlideBackgroundLayer(next.slide, mediaLibrary, fallbackBg)

  return {
    itemId: item.id,
    slideId: next.slide.id,
    kind: next.slide.kind,
    lines: [...next.slide.lines],
    imageData: next.slide.kind === 'image' ? next.slide.imageData ?? null : null,
    backgroundLayer: resolvedBg.layer,
    backgroundAction: next.slide.background?.action ?? 'inherit',
    backgroundLabel: resolvedBg.label,
    groupLabel: next.group.label,
    groupColor: next.group.color,
    slideIndex: next.slide.index,
    style: normalizeSlideStyle(next.slide.style),
    isEndOfItem: false
  }
}

export function deriveNextSlideLines(
  plans: ServicePlan[],
  activePlanId: string | null,
  itemId: string | null,
  currentSlideId: string | null
): string[] {
  const preview = computeNextSlidePreview(plans, activePlanId, itemId, currentSlideId)
  return preview && !preview.isEndOfItem ? preview.lines : []
}

/**
 * Ensures any legacy service plan lacking explicit `categories[]` gets ordered
 * categories derived safely from its existing items' `section` field.
 */
export function normalizeServicePlan(raw: ServicePlan): ServicePlan {
  const existingCats = Array.isArray(raw.categories) ? raw.categories : []
  const catMap = new Map<string, { id: string; name: string; order: number }>()
  existingCats.forEach((c, idx) => {
    if (c && typeof c.id === 'string' && typeof c.name === 'string') {
      catMap.set(c.id, { id: c.id, name: c.name, order: typeof c.order === 'number' ? c.order : idx })
    }
  })

  const legacyLabels: Record<string, string> = {
    'pre-service': 'Pre-Service',
    worship: 'Worship Set',
    message: 'Message',
    closing: 'Closing'
  }

  const items = Array.isArray(raw.items) ? raw.items : []
  for (const item of items) {
    if (!item.section) continue
    if (!catMap.has(item.section)) {
      catMap.set(item.section, {
        id: item.section,
        name: legacyLabels[item.section] ?? item.section,
        order: catMap.size
      })
    }
  }

  const categories = Array.from(catMap.values()).sort((a, b) => a.order - b.order)

  const normalizedItems = items.map((item) => ({
    ...item,
    arrangements: Array.isArray(item.arrangements) && item.arrangements.length > 0 ? item.arrangements : ['Default'],
    activeArrangement: item.activeArrangement || 'Default',
    groups: (Array.isArray(item.groups) ? item.groups : []).map((g) => ({
      ...g,
      slides: (Array.isArray(g.slides) ? g.slides : []).map((s) => ({
        ...s,
        lines: Array.isArray(s.lines) ? s.lines : [],
        style: normalizeSlideStyle(s.style),
        imageData: s.imageData && typeof s.imageData === 'object' ? { ...s.imageData } : undefined,
        background:
          s.background && typeof s.background === 'object'
            ? {
                action:
                  s.background.action === 'set' ||
                  s.background.action === 'clear' ||
                  s.background.action === 'inherit'
                    ? s.background.action
                    : 'inherit',
                mediaId: typeof s.background.mediaId === 'string' ? s.background.mediaId : null,
                dimOpacity:
                  typeof s.background.dimOpacity === 'number' && Number.isFinite(s.background.dimOpacity)
                    ? Math.max(0, Math.min(85, Math.round(s.background.dimOpacity)))
                    : undefined,
                instantSwitch: Boolean(s.background.instantSwitch)
              }
            : undefined
      }))
    }))
  }))

  return {
    id: raw.id,
    name: raw.name || 'Untitled Plan',
    dateLabel: raw.dateLabel || raw.name || 'Untitled Plan',
    categories,
    items: normalizedItems
  }
}
