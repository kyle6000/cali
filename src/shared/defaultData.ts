import type {
  AppState,
  BibleConfig,
  BibleTranslationMeta,
  DisplayInfo,
  GlobalTransitionConfig,
  LiveState,
  MediaAsset,
  NextSlidePreview,
  ServicePlan,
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

export function computeNextSlidePreview(
  plans: ServicePlan[],
  activePlanId: string | null,
  itemId: string | null,
  currentSlideId: string | null
): NextSlidePreview | null {
  if (!activePlanId || !itemId || !currentSlideId) return null
  const plan = plans.find((p) => p.id === activePlanId)
  const item = plan?.items.find((i) => i.id === itemId)
  if (!item) return null

  const lyricSlides = item.groups.flatMap((g) =>
    g.slides
      .filter((s) => s.kind === 'lyric' && s.lines.some((l) => l.trim().length > 0))
      .map((s) => ({ slide: s, group: g }))
  )

  const currentIdx = lyricSlides.findIndex((entry) => entry.slide.id === currentSlideId)
  if (currentIdx === -1) return null
  if (currentIdx + 1 >= lyricSlides.length) {
    return {
      itemId: item.id,
      slideId: null,
      lines: [],
      style: { ...DEFAULT_SLIDE_STYLE },
      isEndOfItem: true
    }
  }

  const next = lyricSlides[currentIdx + 1]
  return {
    itemId: item.id,
    slideId: next.slide.id,
    lines: [...next.slide.lines],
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
        style: normalizeSlideStyle(s.style)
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
