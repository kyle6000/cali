import { findBookSuggestions, matchBookExactOrAlias, type BibleBookMeta } from './bibleBooks'

export type ParsedBibleQuery =
  | {
      kind: 'reference'
      book: BibleBookMeta
      chapter: number
      verseStart: number | null
      verseEnd: number | null
      label: string
    }
  | {
      kind: 'keyword'
      keyword: string
      suggestions: BibleBookMeta[]
    }

export function formatReferenceLabel(
  bookName: string,
  chapter: number,
  verseStart: number | null,
  verseEnd: number | null
): string {
  if (verseStart === null) return `${bookName} ${chapter}`
  if (verseEnd !== null && verseEnd !== verseStart) {
    return `${bookName} ${chapter}:${verseStart}–${verseEnd}`
  }
  return `${bookName} ${chapter}:${verseStart}`
}

/**
 * Parses natural pastor callouts:
 *  - "John 3:16", "jn 3 16", "john 3.16", "rom8:28", "1 cor 13:4", "1jn4:8"
 *  - "John 3:16-18", "John 3:16–18", "Ps 23:1-6"
 *  - "Psalm 23", "ps 91", "John 1"
 * Falls back cleanly to keyword search with optional book prefix suggestions.
 */
export function parseBibleQuery(rawInput: string): ParsedBibleQuery {
  const input = rawInput.trim().replace(/[–—]/g, '-')
  if (!input) {
    return { kind: 'keyword', keyword: '', suggestions: [] }
  }

  // Pattern: <book name (may start with 1/2/3)> <chapter> ([:. ] <verseStart> (- <verseEnd>)?)?
  const match = /^([1-3]?\s*[a-zA-Z][a-zA-Z.\s]*?)\s*(\d{1,3})(?:\s*[:.\s]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?$/.exec(
    input
  )

  if (match) {
    const rawBook = match[1].trim()
    const rawChapter = parseInt(match[2], 10)
    const rawVerseStart = match[3] ? parseInt(match[3], 10) : null
    const rawVerseEnd = match[4] ? parseInt(match[4], 10) : rawVerseStart

    let book = matchBookExactOrAlias(rawBook)
    if (!book) {
      const suggestions = findBookSuggestions(rawBook, 2)
      if (suggestions.length === 1 && rawBook.replace(/\s+/g, '').length >= 2) {
        book = suggestions[0]
      }
    }

    if (book && rawChapter >= 1 && rawChapter <= book.chapters) {
      const start = rawVerseStart && rawVerseStart >= 1 ? rawVerseStart : null
      const end =
        start !== null && rawVerseEnd !== null && rawVerseEnd >= start
          ? rawVerseEnd
          : start
      return {
        kind: 'reference',
        book,
        chapter: rawChapter,
        verseStart: start,
        verseEnd: end,
        label: formatReferenceLabel(book.name, rawChapter, start, end)
      }
    }
  }

  return {
    kind: 'keyword',
    keyword: input,
    suggestions: findBookSuggestions(input, 6)
  }
}
