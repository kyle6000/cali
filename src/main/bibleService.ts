import { app, dialog, BrowserWindow } from 'electron'
import { existsSync, readdirSync, readFileSync, rmSync, mkdirSync } from 'fs'
import { basename, extname, join } from 'path'
import { randomUUID } from 'crypto'
import type {
  BibleImportResult,
  BibleLookupResult,
  BibleSearchHit,
  BibleSplitMode,
  BibleTranslationMeta,
  BibleVerse
} from '../shared/types'
import { BIBLE_BOOKS, getBookById, matchBookExactOrAlias } from '../shared/bibleBooks'
import { formatReferenceLabel, parseBibleQuery } from '../shared/bibleParser'
import { getImportedBiblesDir, writeFileAtomicAbs } from './store'

/**
 * Normalized internal storage format for every bundled or imported Bible JSON file:
 * {
 *   id: "kjv",
 *   abbreviation: "KJV",
 *   name: "King James Version",
 *   language: "English",
 *   isPublicDomain: true,
 *   books: {
 *     "1": { "1": { "1": "In the beginning..." } }
 *   }
 * }
 */
interface NormalizedBibleFile {
  id: string
  abbreviation: string
  name: string
  language: string
  isPublicDomain?: boolean
  books: Record<string, Record<string, Record<string, string>>>
}

interface CachedBible {
  meta: BibleTranslationMeta
  data: NormalizedBibleFile
}

const bibleCache = new Map<string, CachedBible>()
const metaRegistry = new Map<string, { meta: BibleTranslationMeta; absPath: string }>()

function getBundledBiblesDirs(): string[] {
  const dirs: string[] = []
  if (app.isPackaged) {
    dirs.push(join(process.resourcesPath, 'bibles'))
  }
  dirs.push(join(app.getAppPath(), 'resources', 'bibles'))
  return dirs
}

function countStats(books: NormalizedBibleFile['books']): { bookCount: number; verseCount: number } {
  let bookCount = 0
  let verseCount = 0
  for (const bookKey of Object.keys(books)) {
    const chapters = books[bookKey]
    if (!chapters || typeof chapters !== 'object') continue
    bookCount += 1
    for (const chKey of Object.keys(chapters)) {
      const verses = chapters[chKey]
      if (!verses || typeof verses !== 'object') continue
      verseCount += Object.keys(verses).length
    }
  }
  return { bookCount, verseCount }
}

function sanitizeId(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  return cleaned || `bible-${randomUUID().slice(0, 6)}`
}

function loadMetaFromJsonFile(
  absPath: string,
  source: 'bundled' | 'imported'
): BibleTranslationMeta | null {
  try {
    const raw = readFileSync(absPath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<NormalizedBibleFile>
    if (!parsed || typeof parsed !== 'object' || !parsed.books || typeof parsed.books !== 'object') {
      return null
    }
    const stats = countStats(parsed.books)
    if (stats.bookCount === 0 || stats.verseCount === 0) return null
    const fallbackName = basename(absPath, extname(absPath))
    const id = parsed.id ? sanitizeId(parsed.id) : sanitizeId(fallbackName)
    return {
      id,
      abbreviation: (parsed.abbreviation || fallbackName).toUpperCase().slice(0, 12),
      name: parsed.name || fallbackName,
      language: parsed.language || 'English',
      source,
      filePath: source === 'imported' ? absPath : undefined,
      bookCount: stats.bookCount,
      verseCount: stats.verseCount,
      isPublicDomain: parsed.isPublicDomain
    }
  } catch {
    return null
  }
}

export function discoverBibleTranslations(): BibleTranslationMeta[] {
  metaRegistry.clear()

  // 1. Packaged / resources/bibles/*.json
  for (const dir of getBundledBiblesDirs()) {
    if (!existsSync(dir)) continue
    try {
      for (const entry of readdirSync(dir)) {
        if (!entry.toLowerCase().endsWith('.json')) continue
        const absPath = join(dir, entry)
        const meta = loadMetaFromJsonFile(absPath, 'bundled')
        if (meta && !metaRegistry.has(meta.id)) {
          metaRegistry.set(meta.id, { meta, absPath })
        }
      }
    } catch {
      // Ignore unreadable directory
    }
  }

  // 2. User-imported userData/bibles/*.json
  const importedDir = getImportedBiblesDir()
  if (existsSync(importedDir)) {
    try {
      for (const entry of readdirSync(importedDir)) {
        if (!entry.toLowerCase().endsWith('.json')) continue
        const absPath = join(importedDir, entry)
        const meta = loadMetaFromJsonFile(absPath, 'imported')
        if (meta) {
          metaRegistry.set(meta.id, { meta, absPath })
        }
      }
    } catch {
      // Ignore unreadable directory
    }
  }

  return Array.from(metaRegistry.values())
    .map((entry) => entry.meta)
    .sort((a, b) => a.abbreviation.localeCompare(b.abbreviation))
}

function getLoadedBible(translationId: string): CachedBible | null {
  const cached = bibleCache.get(translationId)
  if (cached) return cached

  if (metaRegistry.size === 0) {
    discoverBibleTranslations()
  }
  const entry = metaRegistry.get(translationId)
  if (!entry || !existsSync(entry.absPath)) return null

  try {
    const raw = readFileSync(entry.absPath, 'utf-8')
    const data = JSON.parse(raw) as NormalizedBibleFile
    const loaded: CachedBible = { meta: entry.meta, data }
    bibleCache.set(translationId, loaded)
    return loaded
  } catch {
    return null
  }
}

export function clearBibleCache(): void {
  bibleCache.clear()
  metaRegistry.clear()
}

export function getBibleChapter(
  translationId: string,
  bookId: number,
  chapter: number
): BibleVerse[] {
  const bible = getLoadedBible(translationId)
  if (!bible) return []
  const chapterObj = bible.data.books[String(bookId)]?.[String(chapter)]
  if (!chapterObj) return []

  return Object.keys(chapterObj)
    .map((v) => parseInt(v, 10))
    .filter((n) => Number.isFinite(n))
    .sort((a, b) => a - b)
    .map((verseNum) => ({
      bookId,
      chapter,
      verse: verseNum,
      text: chapterObj[String(verseNum)]
    }))
}

export function lookupBibleQuery(translationId: string, rawQuery: string): BibleLookupResult {
  const query = rawQuery.trim()
  if (!query) return { kind: 'empty' }

  const bible = getLoadedBible(translationId)
  if (!bible) {
    return { kind: 'empty', reason: 'Translation not loaded' }
  }

  const parsed = parseBibleQuery(query)
  if (parsed.kind === 'reference') {
    const verses = getBibleChapter(translationId, parsed.book.id, parsed.chapter)
    if (verses.length === 0) {
      return { kind: 'empty', reason: `No verses found for ${parsed.label}` }
    }
    const maxVerse = verses[verses.length - 1].verse
    const vStart = parsed.verseStart ? Math.min(parsed.verseStart, maxVerse) : 1
    const vEnd = parsed.verseEnd ? Math.min(parsed.verseEnd, maxVerse) : vStart
    return {
      kind: 'reference',
      bookId: parsed.book.id,
      bookName: parsed.book.name,
      chapter: parsed.chapter,
      verseStart: vStart,
      verseEnd: Math.max(vStart, vEnd),
      label: formatReferenceLabel(parsed.book.name, parsed.chapter, parsed.verseStart ? vStart : null, parsed.verseStart ? Math.max(vStart, vEnd) : null),
      verses
    }
  }

  // Offline full-text keyword search capped cleanly at 100 ranked hits
  const term = parsed.keyword.toLowerCase()
  const hits: BibleSearchHit[] = []
  const maxHits = 100

  for (const book of BIBLE_BOOKS) {
    const bookObj = bible.data.books[String(book.id)]
    if (!bookObj) continue
    for (const chKey of Object.keys(bookObj)) {
      const chObj = bookObj[chKey]
      if (!chObj) continue
      const chNum = parseInt(chKey, 10)
      for (const vKey of Object.keys(chObj)) {
        const text = chObj[vKey]
        if (!text) continue
        if (text.toLowerCase().includes(term)) {
          hits.push({
            bookId: book.id,
            bookName: book.name,
            chapter: chNum,
            verse: parseInt(vKey, 10),
            text
          })
          if (hits.length >= maxHits) {
            return {
              kind: 'keyword',
              query: parsed.keyword,
              hits,
              suggestions: parsed.suggestions.map((s) => ({ id: s.id, name: s.name, abbr: s.abbr }))
            }
          }
        }
      }
    }
  }

  return {
    kind: 'keyword',
    query: parsed.keyword,
    hits,
    suggestions: parsed.suggestions.map((s) => ({ id: s.id, name: s.name, abbr: s.abbr }))
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeJsonInput(raw: string, fileName: string): NormalizedBibleFile | null {
  const parsed = JSON.parse(raw) as unknown
  if (!parsed || typeof parsed !== 'object') return null

  // Format A: Already NormalizedBibleFile
  const maybeNorm = parsed as Partial<NormalizedBibleFile>
  if (maybeNorm.books && typeof maybeNorm.books === 'object' && !Array.isArray(maybeNorm.books)) {
    const stats = countStats(maybeNorm.books)
    if (stats.verseCount > 0) {
      const base = basename(fileName, extname(fileName))
      return {
        id: sanitizeId(maybeNorm.id || base),
        abbreviation: (maybeNorm.abbreviation || base).toUpperCase().slice(0, 12),
        name: maybeNorm.name || base,
        language: maybeNorm.language || 'English',
        isPublicDomain: maybeNorm.isPublicDomain,
        books: maybeNorm.books
      }
    }
  }

  // Format B: Array of books (e.g. [{ name, abbrev, chapters: [["verse1", "verse2"], ...] }])
  if (Array.isArray(parsed)) {
    const books: NormalizedBibleFile['books'] = {}
    parsed.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return
      const obj = entry as { name?: string; abbrev?: string; chapters?: unknown[] }
      const matched =
        (obj.name && matchBookExactOrAlias(obj.name)) ||
        (obj.abbrev && matchBookExactOrAlias(obj.abbrev)) ||
        getBookById(idx + 1)
      if (!matched || !Array.isArray(obj.chapters)) return
      const bKey = String(matched.id)
      books[bKey] = books[bKey] ?? {}
      obj.chapters.forEach((chArr, chIdx) => {
        if (!Array.isArray(chArr)) return
        const cKey = String(chIdx + 1)
        books[bKey][cKey] = books[bKey][cKey] ?? {}
        chArr.forEach((vText, vIdx) => {
          if (typeof vText === 'string' && vText.trim()) {
            books[bKey][cKey][String(vIdx + 1)] = vText.trim()
          }
        })
      })
    })
    const stats = countStats(books)
    if (stats.verseCount > 0) {
      const base = basename(fileName, extname(fileName))
      return {
        id: sanitizeId(base),
        abbreviation: base.toUpperCase().slice(0, 12),
        name: base,
        language: 'English',
        books
      }
    }
  }

  // Format C: Flat dict { "Genesis": { "1": { "1": "..." } } } or { "verses": [{ book, chapter, verse, text }] }
  const obj = parsed as Record<string, unknown>
  if (Array.isArray(obj.verses)) {
    const books: NormalizedBibleFile['books'] = {}
    for (const v of obj.verses) {
      if (!v || typeof v !== 'object') continue
      const row = v as { book?: number | string; book_name?: string; chapter?: number; verse?: number; text?: string }
      const matched =
        typeof row.book === 'number'
          ? getBookById(row.book)
          : matchBookExactOrAlias(String(row.book_name || row.book || ''))
      if (!matched || !row.chapter || !row.verse || !row.text) continue
      const bKey = String(matched.id)
      const cKey = String(row.chapter)
      books[bKey] = books[bKey] ?? {}
      books[bKey][cKey] = books[bKey][cKey] ?? {}
      books[bKey][cKey][String(row.verse)] = String(row.text).trim()
    }
    const stats = countStats(books)
    if (stats.verseCount > 0) {
      const meta = (obj.metadata as Record<string, string> | undefined) ?? {}
      const base = basename(fileName, extname(fileName))
      return {
        id: sanitizeId(meta.shortname || base),
        abbreviation: (meta.shortname || base).toUpperCase().slice(0, 12),
        name: meta.name || base,
        language: meta.lang || 'English',
        books
      }
    }
  }

  // Format D: Book-name keyed map { "Genesis": { "1": { "1": "text" } } }
  const books: NormalizedBibleFile['books'] = {}
  for (const [bookKey, chVal] of Object.entries(obj)) {
    const matched = matchBookExactOrAlias(bookKey)
    if (!matched || !chVal || typeof chVal !== 'object' || Array.isArray(chVal)) continue
    const bId = String(matched.id)
    books[bId] = {}
    for (const [chKey, vVal] of Object.entries(chVal as Record<string, unknown>)) {
      if (!vVal || typeof vVal !== 'object' || Array.isArray(vVal)) continue
      books[bId][chKey] = {}
      for (const [vKey, text] of Object.entries(vVal as Record<string, unknown>)) {
        if (typeof text === 'string' && text.trim()) {
          books[bId][chKey][vKey] = text.trim()
        }
      }
    }
  }
  const stats = countStats(books)
  if (stats.verseCount > 0) {
    const base = basename(fileName, extname(fileName))
    return {
      id: sanitizeId(base),
      abbreviation: base.toUpperCase().slice(0, 12),
      name: base,
      language: 'English',
      books
    }
  }

  return null
}

/**
 * Parses Zefania XML, OpenSong XML, and OSIS XML into NormalizedBibleFile.
 */
function normalizeXmlInput(raw: string, fileName: string): NormalizedBibleFile | null {
  const base = basename(fileName, extname(fileName))
  const books: NormalizedBibleFile['books'] = {}

  const titleMatch = /biblename="([^"]+)"/i.exec(raw) || /<title[^>]*>([^<]+)<\/title>/i.exec(raw)
  const identMatch = /identifier="([^"]+)"/i.exec(raw) || /<identifier[^>]*>([^<]+)<\/identifier>/i.exec(raw)
  const langMatch = /language="([^"]+)"/i.exec(raw) || /<language[^>]*>([^<]+)<\/language>/i.exec(raw)

  // Zefania XML: <BIBLEBOOK bnumber="1" bname="Genesis"><CHAPTER cnumber="1"><VERS vnumber="1">text</VERS>
  if (/<BIBLEBOOK/i.test(raw)) {
    const bookRegex = /<BIBLEBOOK\b([^>]*)>([\s\S]*?)<\/BIBLEBOOK>/gi
    let bMatch: RegExpExecArray | null
    while ((bMatch = bookRegex.exec(raw)) !== null) {
      const attrs = bMatch[1]
      const body = bMatch[2]
      const numMatch = /bnumber="(\d+)"/i.exec(attrs)
      const nameMatch = /bname="([^"]+)"/i.exec(attrs)
      const matched = numMatch
        ? getBookById(parseInt(numMatch[1], 10))
        : nameMatch
          ? matchBookExactOrAlias(nameMatch[1])
          : undefined
      if (!matched) continue
      const bKey = String(matched.id)
      books[bKey] = books[bKey] ?? {}

      const chRegex = /<CHAPTER\b[^>]*cnumber="(\d+)"[^>]*>([\s\S]*?)<\/CHAPTER>/gi
      let cMatch: RegExpExecArray | null
      while ((cMatch = chRegex.exec(body)) !== null) {
        const cKey = cMatch[1]
        books[bKey][cKey] = books[bKey][cKey] ?? {}
        const vRegex = /<VERS\b[^>]*vnumber="(\d+)"[^>]*>([\s\S]*?)<\/VERS>/gi
        let vMatch: RegExpExecArray | null
        while ((vMatch = vRegex.exec(cMatch[2])) !== null) {
          const text = decodeXmlEntities(vMatch[2].replace(/<[^>]+>/g, ''))
          if (text) books[bKey][cKey][vMatch[1]] = text
        }
      }
    }
  }
  // OpenSong XML: <b n="Genesis"><c n="1"><v n="1">text</v>
  else if (/<b\s+n="/i.test(raw)) {
    const bookRegex = /<b\b[^>]*n="([^"]+)"[^>]*>([\s\S]*?)<\/b>/gi
    let bMatch: RegExpExecArray | null
    while ((bMatch = bookRegex.exec(raw)) !== null) {
      const matched = matchBookExactOrAlias(bMatch[1])
      if (!matched) continue
      const bKey = String(matched.id)
      books[bKey] = books[bKey] ?? {}
      const chRegex = /<c\b[^>]*n="(\d+)"[^>]*>([\s\S]*?)<\/c>/gi
      let cMatch: RegExpExecArray | null
      while ((cMatch = chRegex.exec(bMatch[2])) !== null) {
        const cKey = cMatch[1]
        books[bKey][cKey] = books[bKey][cKey] ?? {}
        const vRegex = /<v\b[^>]*n="(\d+)"[^>]*>([\s\S]*?)<\/v>/gi
        let vMatch: RegExpExecArray | null
        while ((vMatch = vRegex.exec(cMatch[2])) !== null) {
          const text = decodeXmlEntities(vMatch[2].replace(/<[^>]+>/g, ''))
          if (text) books[bKey][cKey][vMatch[1]] = text
        }
      }
    }
  }
  // OSIS XML: <verse osisID="Gen.1.1">text</verse>
  else if (/<verse\b[^>]*osisID="/i.test(raw)) {
    const vRegex = /<verse\b[^>]*osisID="([^".]+)\.(\d+)\.(\d+)"[^>]*>([\s\S]*?)<\/verse>/gi
    let vMatch: RegExpExecArray | null
    while ((vMatch = vRegex.exec(raw)) !== null) {
      const matched = matchBookExactOrAlias(vMatch[1])
      if (!matched) continue
      const bKey = String(matched.id)
      const cKey = vMatch[2]
      const vKey = vMatch[3]
      const text = decodeXmlEntities(vMatch[4].replace(/<[^>]+>/g, ''))
      if (!text) continue
      books[bKey] = books[bKey] ?? {}
      books[bKey][cKey] = books[bKey][cKey] ?? {}
      books[bKey][cKey][vKey] = text
    }
  }

  const stats = countStats(books)
  if (stats.verseCount === 0) return null

  const name = titleMatch ? decodeXmlEntities(titleMatch[1]) : base
  const abbr = (identMatch ? decodeXmlEntities(identMatch[1]) : base).toUpperCase().slice(0, 12)
  const language = langMatch ? decodeXmlEntities(langMatch[1]) : 'English'

  return {
    id: sanitizeId(abbr || base),
    abbreviation: abbr,
    name,
    language,
    books
  }
}

export async function importBibleTranslationDialog(
  parentWindow: BrowserWindow | null
): Promise<BibleImportResult> {
  const options: Electron.OpenDialogOptions = {
    title: 'Import Bible Translation (JSON / XML)',
    properties: ['openFile'],
    filters: [
      { name: 'Bible Files (JSON, XML)', extensions: ['json', 'xml'] },
      { name: 'JSON', extensions: ['json'] },
      { name: 'XML (Zefania, OpenSong, OSIS)', extensions: ['xml'] }
    ]
  }

  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options)

  if (result.canceled || result.filePaths.length === 0) {
    return { ok: true, canceled: true }
  }

  const sourcePath = result.filePaths[0]
  try {
    const raw = readFileSync(sourcePath, 'utf-8')
    const ext = extname(sourcePath).toLowerCase()
    const normalized =
      ext === '.xml'
        ? normalizeXmlInput(raw, sourcePath)
        : normalizeJsonInput(raw, sourcePath)

    if (!normalized) {
      return {
        ok: false,
        error: 'Could not recognize Bible format. Supported formats: normalized JSON, Zefania XML, OpenSong XML, and OSIS XML.'
      }
    }

    const dir = getImportedBiblesDir()
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
    const destPath = join(dir, `${normalized.id}.json`)
    await writeFileAtomicAbs(destPath, JSON.stringify(normalized))

    clearBibleCache()
    const stats = countStats(normalized.books)
    const meta: BibleTranslationMeta = {
      id: normalized.id,
      abbreviation: normalized.abbreviation,
      name: normalized.name,
      language: normalized.language,
      source: 'imported',
      filePath: destPath,
      bookCount: stats.bookCount,
      verseCount: stats.verseCount,
      isPublicDomain: normalized.isPublicDomain
    }
    return { ok: true, translation: meta }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse Bible file.'
    }
  }
}

export function deleteImportedBibleTranslation(translationId: string): { ok: boolean; error?: string } {
  discoverBibleTranslations()
  const entry = metaRegistry.get(translationId)
  if (!entry) {
    return { ok: false, error: 'Translation not found.' }
  }
  if (entry.meta.source !== 'imported' || !entry.meta.filePath) {
    return { ok: false, error: 'Only user-imported translations can be deleted.' }
  }
  try {
    if (existsSync(entry.absPath)) {
      rmSync(entry.absPath, { force: true })
    }
    clearBibleCache()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to delete translation.' }
  }
}

/**
 * Splits verses cleanly into readable slide line arrays for projection.
 */
export function splitVersesIntoSlides(
  verses: BibleVerse[],
  referenceLabel: string,
  translationAbbr: string,
  options: {
    splitMode: BibleSplitMode
    includeTranslationInSlide: boolean
    includeVerseNumbers: boolean
    maxLinesPerSlide: number
    maxCharsPerSlide: number
  }
): Array<{ lines: string[]; referenceLabel: string }> {
  if (verses.length === 0) return []
  const footer = options.includeTranslationInSlide
    ? `${referenceLabel} (${translationAbbr})`
    : referenceLabel

  const wrapWords = (text: string, maxCharsPerLine = 42): string[] => {
    const words = text.trim().split(/\s+/)
    const lines: string[] = []
    let current = ''
    for (const word of words) {
      if (!current) {
        current = word
      } else if (current.length + 1 + word.length <= maxCharsPerLine) {
        current = `${current} ${word}`
      } else {
        lines.push(current)
        current = word
      }
    }
    if (current) lines.push(current)
    return lines
  }

  if (options.splitMode === 'single-slide') {
    const combined = verses
      .map((v) => (options.includeVerseNumbers ? `${v.verse} ${v.text}` : v.text))
      .join(' ')
    const lines = wrapWords(combined, 48)
    return [{ lines: [...lines, footer], referenceLabel: footer }]
  }

  if (options.splitMode === 'per-verse') {
    return verses.map((v) => {
      const book = getBookById(v.bookId)
      const singleRef = book ? `${book.name} ${v.chapter}:${v.verse}` : `${referenceLabel}`
      const singleFooter = options.includeTranslationInSlide
        ? `${singleRef} (${translationAbbr})`
        : singleRef
      const text = options.includeVerseNumbers ? `${v.verse} ${v.text}` : v.text
      const lines = wrapWords(text, 44)
      return { lines: [...lines, singleFooter], referenceLabel: singleFooter }
    })
  }

  // 'max-lines' word-boundary auto-split
  const combined = verses
    .map((v) => (options.includeVerseNumbers ? `${v.verse} ${v.text}` : v.text))
    .join(' ')
  const maxChars = Math.max(80, options.maxCharsPerSlide || 180)
  const maxLines = Math.max(2, options.maxLinesPerSlide || 4)
  const allWrapped = wrapWords(combined, 44)

  const chunks: Array<{ lines: string[]; referenceLabel: string }> = []
  let buf: string[] = []
  let bufChars = 0

  for (const line of allWrapped) {
    if (buf.length > 0 && (buf.length >= maxLines || bufChars + line.length > maxChars)) {
      chunks.push({ lines: [...buf, footer], referenceLabel: footer })
      buf = []
      bufChars = 0
    }
    buf.push(line)
    bufChars += line.length + 1
  }
  if (buf.length > 0) {
    chunks.push({ lines: [...buf, footer], referenceLabel: footer })
  }
  return chunks
}
