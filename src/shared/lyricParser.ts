import type { MediaAsset } from './types'
import { GROUP_COLORS } from './defaultData'

export type ParsedSectionType =
  | 'intro'
  | 'verse'
  | 'pre-chorus'
  | 'chorus'
  | 'bridge'
  | 'tag'
  | 'outro'
  | 'other'

export type LyricSplitMode = 'blank-lines' | 'fixed-lines'

export interface LyricParseOptions {
  splitMode: LyricSplitMode
  linesPerSlide: number
  stripChords: boolean
  uppercase: boolean
  reuseRepeatedMarkers: boolean
  includeBlankEndSlide: boolean
  defaultSectionLabel?: string
}

export interface ParsedLyricSection {
  label: string
  sectionType: ParsedSectionType
  color: string
  slides: string[][]
  wasRepeatedRef?: boolean
}

export interface ParsedLyricsResult {
  sections: ParsedLyricSection[]
  stats: {
    sectionCount: number
    totalSlides: number
    removedChordLines: number
    repeatedSectionsExpanded: number
  }
}

const SECTION_KEYWORDS: Array<{
  type: ParsedSectionType
  color: string
  pattern: RegExp
  normalizeLabel: (raw: string) => string
}> = [
  {
    type: 'pre-chorus',
    color: GROUP_COLORS.preChorus,
    pattern: /^(?:pre[\s-]*chorus|pc)(?:\s*(\d+))?(?:\s*[x×]\s*(\d+))?$/i,
    normalizeLabel: (raw) => {
      const m = raw.match(/^(?:pre[\s-]*chorus|pc)(?:\s*(\d+))?/i)
      return m?.[1] ? `PRE-CHORUS ${m[1]}` : 'PRE-CHORUS'
    }
  },
  {
    type: 'chorus',
    color: GROUP_COLORS.chorus,
    pattern: /^(?:post[\s-]*chorus|chorus|refrain|hook|c)(?:\s*(\d+))?(?:\s*[x×]\s*(\d+))?$/i,
    normalizeLabel: (raw) => {
      if (/^post[\s-]*chorus/i.test(raw)) {
        const m = raw.match(/(\d+)/)
        return m ? `POST-CHORUS ${m[1]}` : 'POST-CHORUS'
      }
      const m = raw.match(/^(?:chorus|refrain|hook|c)(?:\s*(\d+))?/i)
      return m?.[1] ? `CHORUS ${m[1]}` : 'CHORUS'
    }
  },
  {
    type: 'verse',
    color: GROUP_COLORS.verse,
    pattern: /^(?:verse|stanza|v)(?:\s*(\d+))?(?:\s*[x×]\s*(\d+))?$/i,
    normalizeLabel: (raw) => {
      const m = raw.match(/^(?:verse|stanza|v)(?:\s*(\d+))?/i)
      return m?.[1] ? `VERSE ${m[1]}` : 'VERSE'
    }
  },
  {
    type: 'bridge',
    color: GROUP_COLORS.bridge,
    pattern: /^(?:bridge|vamp|spontaneous|b)(?:\s*(\d+))?(?:\s*[x×]\s*(\d+))?$/i,
    normalizeLabel: (raw) => {
      if (/^vamp/i.test(raw)) return 'VAMP'
      if (/^spontaneous/i.test(raw)) return 'SPONTANEOUS'
      const m = raw.match(/^(?:bridge|b)(?:\s*(\d+))?/i)
      return m?.[1] ? `BRIDGE ${m[1]}` : 'BRIDGE'
    }
  },
  {
    type: 'intro',
    color: GROUP_COLORS.intro,
    pattern: /^(?:intro|instrumental|interlude|turnaround)(?:\s*(\d+))?$/i,
    normalizeLabel: (raw) => {
      if (/^instrumental/i.test(raw)) return 'INSTRUMENTAL'
      if (/^interlude/i.test(raw)) return 'INTERLUDE'
      if (/^turnaround/i.test(raw)) return 'TURNAROUND'
      return 'INTRO'
    }
  },
  {
    type: 'tag',
    color: GROUP_COLORS.tag,
    pattern: /^(?:tag|coda)(?:\s*(\d+))?$/i,
    normalizeLabel: (raw) => {
      if (/^coda/i.test(raw)) return 'CODA'
      const m = raw.match(/(\d+)/)
      return m ? `TAG ${m[1]}` : 'TAG'
    }
  },
  {
    type: 'outro',
    color: GROUP_COLORS.outro,
    pattern: /^(?:outro|ending)(?:\s*(\d+))?$/i,
    normalizeLabel: (raw) => (/^ending/i.test(raw) ? 'ENDING' : 'OUTRO')
  }
]

function unwrapHeaderLine(rawLine: string): { text: string; isExplicitlyMarked: boolean } {
  const trimmed = rawLine.trim()
  if (!trimmed) return { text: '', isExplicitlyMarked: false }

  // Bold markdown **Chorus**
  const boldMatch = trimmed.match(/^\*\*(.+?)\*\*:?$/)
  if (boldMatch) {
    return { text: boldMatch[1].trim(), isExplicitlyMarked: true }
  }
  // Bracketed [Verse 1]
  const bracketMatch = trimmed.match(/^\[([^\]]+)\]:?$/)
  if (bracketMatch) {
    return { text: bracketMatch[1].trim(), isExplicitlyMarked: true }
  }
  // Parenthesized (Chorus)
  const parenMatch = trimmed.match(/^\(([^)]+)\):?$/)
  if (parenMatch) {
    return { text: parenMatch[1].trim(), isExplicitlyMarked: true }
  }
  // Colon-suffixed Bridge:
  const colonMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9\s-]{0,24}):$/)
  if (colonMatch) {
    return { text: colonMatch[1].trim(), isExplicitlyMarked: true }
  }
  return { text: trimmed, isExplicitlyMarked: false }
}

function matchSectionHeader(
  rawLine: string
): { label: string; sectionType: ParsedSectionType; color: string; lookupKey: string } | null {
  const { text, isExplicitlyMarked } = unwrapHeaderLine(rawLine)
  if (!text) return null

  // Reject long lines as headers
  if (text.length > 32) return null

  for (const def of SECTION_KEYWORDS) {
    if (def.pattern.test(text)) {
      const normalized = def.normalizeLabel(text)
      return {
        label: normalized,
        sectionType: def.type,
        color: def.color,
        lookupKey: normalized.toLowerCase()
      }
    }
  }

  // Only treat arbitrary text as a custom header if explicitly wrapped like [Interlude A] or "Tag:"
  if (isExplicitlyMarked && /^[A-Za-z][A-Za-z0-9\s'-]{0,22}$/.test(text)) {
    const clean = text.toUpperCase()
    return {
      label: clean,
      sectionType: 'other',
      color: GROUP_COLORS.scripture,
      lookupKey: clean.toLowerCase()
    }
  }

  return null
}

// Strict chord token matcher: matches G, D/F#, Em7, Cmaj7, Asus4, Bb, F#m7b5, N.C., etc.
const CHORD_TOKEN_RE =
  /^(?:N\.C\.?|[A-G](?:#|b)?(?:maj|min|m|M|aug|dim|sus|add|no)?\d{0,2}(?:[#b]\d{1,2})*(?:\([^)]*\))?(?:\/[A-G](?:#|b)?)?)$/

const COMMON_ENGLISH_WORDS = new Set(['I', 'A', 'Am'])

export function isChordLine(rawLine: string): boolean {
  const trimmed = rawLine.trim()
  if (!trimmed) return false

  // Remove bar lines and repeat markers like | C | G | (x2)
  const stripped = trimmed
    .replace(/\|/g, ' ')
    .replace(/\(\s*[x×]?\s*\d+\s*\)/gi, ' ')
    .replace(/[-–—]{2,}/g, ' ')
    .replace(/[·•,]+/g, ' ')
    .trim()

  if (!stripped) return false

  const tokens = stripped.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return false

  let chordCount = 0
  let nonAmbiguousChordCount = 0

  for (const tok of tokens) {
    if (!CHORD_TOKEN_RE.test(tok)) {
      return false
    }
    chordCount += 1
    if (!COMMON_ENGLISH_WORDS.has(tok)) {
      nonAmbiguousChordCount += 1
    }
  }

  // Never drop a single-word line that is just "I", "A", or "Am"
  if (chordCount === 1 && nonAmbiguousChordCount === 0) {
    return false
  }
  // If every token is "I" / "A" / "Am" (e.g. "I am" capitalized weird), keep it
  if (nonAmbiguousChordCount === 0) {
    return false
  }

  return true
}

export function looksLikeFullSong(text: string): boolean {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 4) return false
  const hasHeader = lines.some((l) => matchSectionHeader(l) !== null)
  return hasHeader || lines.length >= 6
}

function splitLinesIntoSlides(
  lines: string[],
  splitMode: LyricSplitMode,
  linesPerSlide: number
): string[][] {
  const maxLines = Math.max(1, Math.min(8, Math.round(linesPerSlide || 4)))
  const slides: string[][] = []

  if (splitMode === 'blank-lines') {
    const stanzas: string[][] = []
    let current: string[] = []
    for (const line of lines) {
      if (!line.trim()) {
        if (current.length > 0) {
          stanzas.push(current)
          current = []
        }
      } else {
        current.push(line.trim())
      }
    }
    if (current.length > 0) stanzas.push(current)

    for (const stanza of stanzas) {
      if (stanza.length <= maxLines) {
        slides.push(stanza)
      } else {
        for (let i = 0; i < stanza.length; i += maxLines) {
          slides.push(stanza.slice(i, i + maxLines))
        }
      }
    }
    return slides
  }

  // fixed-lines mode
  const nonEmpty = lines.map((l) => l.trim()).filter(Boolean)
  for (let i = 0; i < nonEmpty.length; i += maxLines) {
    slides.push(nonEmpty.slice(i, i + maxLines))
  }
  return slides
}

export function parseFullLyrics(
  rawText: string,
  options: LyricParseOptions
): ParsedLyricsResult {
  const rawLines = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')

  interface RawSection {
    label: string
    sectionType: ParsedSectionType
    color: string
    lookupKey: string
    lines: string[]
  }

  const rawSections: RawSection[] = []
  let current: RawSection | null = null
  let removedChordLines = 0
  let autoVerseCount = 0

  const ensureDefaultSection = (): RawSection => {
    if (!current) {
      autoVerseCount += 1
      const label = options.defaultSectionLabel?.trim().toUpperCase() || `VERSE ${autoVerseCount}`
      current = {
        label,
        sectionType: 'verse',
        color: GROUP_COLORS.verse,
        lookupKey: label.toLowerCase(),
        lines: []
      }
      rawSections.push(current)
    }
    return current
  }

  for (const line of rawLines) {
    const trimmed = line.trim()
    if (!trimmed) {
      if (current && current.lines.length > 0 && current.lines[current.lines.length - 1] !== '') {
        current.lines.push('')
      }
      continue
    }

    const header = matchSectionHeader(trimmed)
    if (header) {
      current = {
        label: header.label,
        sectionType: header.sectionType,
        color: header.color,
        lookupKey: header.lookupKey,
        lines: []
      }
      rawSections.push(current)
      continue
    }

    if (options.stripChords && isChordLine(trimmed)) {
      removedChordLines += 1
      continue
    }

    const sec = ensureDefaultSection()
    sec.lines.push(options.uppercase ? trimmed.toUpperCase() : trimmed)
  }

  const savedSlidesByKey = new Map<string, string[][]>()
  const savedSlidesByType = new Map<ParsedSectionType, string[][]>()
  const resultSections: ParsedLyricSection[] = []
  let repeatedSectionsExpanded = 0

  for (const raw of rawSections) {
    const trimmedLines = [...raw.lines]
    while (trimmedLines.length > 0 && trimmedLines[trimmedLines.length - 1] === '') {
      trimmedLines.pop()
    }
    while (trimmedLines.length > 0 && trimmedLines[0] === '') {
      trimmedLines.shift()
    }

    let slides = splitLinesIntoSlides(trimmedLines, options.splitMode, options.linesPerSlide)
    let wasRepeatedRef = false

    if (slides.length === 0 && options.reuseRepeatedMarkers) {
      const matchExact = savedSlidesByKey.get(raw.lookupKey)
      const matchType =
        !matchExact && raw.sectionType !== 'other'
          ? savedSlidesByType.get(raw.sectionType)
          : undefined
      const reused = matchExact ?? matchType
      if (reused && reused.length > 0) {
        slides = reused.map((s) => [...s])
        wasRepeatedRef = true
        repeatedSectionsExpanded += 1
      }
    } else if (slides.length > 0) {
      savedSlidesByKey.set(raw.lookupKey, slides.map((s) => [...s]))
      if (!savedSlidesByType.has(raw.sectionType)) {
        savedSlidesByType.set(raw.sectionType, slides.map((s) => [...s]))
      }
    }

    if (slides.length === 0) continue

    resultSections.push({
      label: raw.label,
      sectionType: raw.sectionType,
      color: raw.color,
      slides,
      wasRepeatedRef
    })
  }

  if (options.includeBlankEndSlide && resultSections.length > 0) {
    resultSections.push({
      label: 'END',
      sectionType: 'outro',
      color: GROUP_COLORS.outro,
      slides: [[]]
    })
  }

  const totalSlides = resultSections.reduce((sum, sec) => sum + sec.slides.length, 0)

  return {
    sections: resultSections,
    stats: {
      sectionCount: resultSections.length,
      totalSlides,
      removedChordLines,
      repeatedSectionsExpanded
    }
  }
}

const MOOD_KEYWORDS: Record<ParsedSectionType, string[]> = {
  intro: ['indigo', 'emerald', 'still', 'ocean', 'blue', 'night', 'cool', 'calm', 'soft', 'mist'],
  verse: ['indigo', 'emerald', 'still', 'ocean', 'blue', 'night', 'cool', 'calm', 'soft'],
  'pre-chorus': ['velvet', 'midnight', 'dusk', 'purple', 'deep', 'glow', 'beam', 'storm'],
  bridge: ['velvet', 'midnight', 'dusk', 'purple', 'deep', 'glow', 'beam', 'storm'],
  chorus: ['ember', 'aurora', 'spectrum', 'gold', 'fire', 'light', 'sun', 'bright', 'warm'],
  tag: ['ember', 'aurora', 'spectrum', 'gold', 'fire', 'light', 'sun', 'bright', 'warm'],
  outro: ['mist', 'dusk', 'indigo', 'peace', 'fade', 'emerald', 'calm'],
  other: ['aurora', 'indigo', 'midnight', 'velvet']
}

/**
 * Deterministically assigns mood-matched background media IDs per section.
 * Repeated sections of the same `sectionType` (e.g. Chorus #1, #2, #3) share
 * the exact same mediaId for visual consistency and zero-restart playback.
 */
export function autoMatchSectionBackgrounds(
  sections: ParsedLyricSection[],
  availableMedia: MediaAsset[],
  seed = 0
): Record<number, string | null> {
  const result: Record<number, string | null> = {}
  const usable = availableMedia.filter(
    (m) => !m.missing && (m.type === 'gradient' || m.type === 'gif' || m.type === 'video')
  )
  if (usable.length === 0) {
    sections.forEach((_, idx) => {
      result[idx] = null
    })
    return result
  }

  const chosenByType = new Map<ParsedSectionType, string>()
  const usedIds = new Set<string>()
  const safeSeed = Math.abs(Math.floor(seed))

  sections.forEach((sec, idx) => {
    const existing = chosenByType.get(sec.sectionType)
    if (existing) {
      result[idx] = existing
      return
    }

    const keywords = MOOD_KEYWORDS[sec.sectionType] ?? MOOD_KEYWORDS.other
    const ranked = usable
      .map((asset, originalIndex) => {
        const hay = `${asset.name} ${asset.preset ?? ''}`.toLowerCase()
        let score = 0
        for (const kw of keywords) {
          if (hay.includes(kw)) score += 3
        }
        if (usedIds.has(asset.id)) score -= 2
        return { asset, score, originalIndex }
      })
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        return a.originalIndex - b.originalIndex
      })

    const topScore = ranked[0].score
    const pool = ranked.filter((r) => r.score >= topScore - 1)
    const pick = pool[(safeSeed + chosenByType.size) % pool.length] ?? ranked[0]

    chosenByType.set(sec.sectionType, pick.asset.id)
    usedIds.add(pick.asset.id)
    result[idx] = pick.asset.id
  })

  return result
}
