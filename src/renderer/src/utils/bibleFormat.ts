import type { BibleCopyFormat, BibleVerse } from '@shared/types'
import { getBookById } from '@shared/bibleBooks'

export function formatVersesForCopy(
  verses: BibleVerse[],
  referenceLabel: string,
  translationAbbr: string,
  format: BibleCopyFormat
): string {
  if (verses.length === 0) return ''
  const refSuffix = translationAbbr ? `${referenceLabel} (${translationAbbr})` : referenceLabel
  const plainText = verses.map((v) => v.text).join(' ')
  const numberedText = verses.map((v) => `${v.verse} ${v.text}`).join(' ')

  switch (format) {
    case 'text-ref':
      return `"${plainText}" — ${refSuffix}`
    case 'ref-text':
      return `${refSuffix}\n${plainText}`
    case 'text-only':
      return plainText
    case 'numbered':
      return `${numberedText} — ${refSuffix}`
  }
}

export function makeSelectionLabel(verses: BibleVerse[]): string {
  if (verses.length === 0) return ''
  const sorted = [...verses].sort((a, b) => a.verse - b.verse)
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const book = getBookById(first.bookId)?.name ?? `Book ${first.bookId}`
  if (first.verse === last.verse) {
    return `${book} ${first.chapter}:${first.verse}`
  }
  return `${book} ${first.chapter}:${first.verse}–${last.verse}`
}
