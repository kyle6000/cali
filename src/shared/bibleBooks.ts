export interface BibleBookMeta {
  id: number // 1–66 canonical order
  name: string
  testament: 'OT' | 'NT'
  chapters: number
  abbr: string
  aliases: string[]
}

export const BIBLE_BOOKS: BibleBookMeta[] = [
  // Old Testament (39)
  { id: 1, name: 'Genesis', testament: 'OT', chapters: 50, abbr: 'Gen', aliases: ['gen', 'ge', 'gn', 'genesis'] },
  { id: 2, name: 'Exodus', testament: 'OT', chapters: 40, abbr: 'Exod', aliases: ['exod', 'ex', 'exo', 'exodus'] },
  { id: 3, name: 'Leviticus', testament: 'OT', chapters: 27, abbr: 'Lev', aliases: ['lev', 'le', 'lv', 'leviticus'] },
  { id: 4, name: 'Numbers', testament: 'OT', chapters: 36, abbr: 'Num', aliases: ['num', 'nu', 'nm', 'nb', 'numbers'] },
  { id: 5, name: 'Deuteronomy', testament: 'OT', chapters: 34, abbr: 'Deut', aliases: ['deut', 'de', 'dt', 'deu', 'deuteronomy'] },
  { id: 6, name: 'Joshua', testament: 'OT', chapters: 24, abbr: 'Josh', aliases: ['josh', 'jos', 'jsh', 'joshua'] },
  { id: 7, name: 'Judges', testament: 'OT', chapters: 21, abbr: 'Judg', aliases: ['judg', 'jdg', 'jg', 'jdgs', 'judges'] },
  { id: 8, name: 'Ruth', testament: 'OT', chapters: 4, abbr: 'Ruth', aliases: ['ruth', 'rth', 'ru'] },
  { id: 9, name: '1 Samuel', testament: 'OT', chapters: 31, abbr: '1 Sam', aliases: ['1sam', '1sa', '1s', '1 samuel', 'i samuel', '1st samuel'] },
  { id: 10, name: '2 Samuel', testament: 'OT', chapters: 24, abbr: '2 Sam', aliases: ['2sam', '2sa', '2s', '2 samuel', 'ii samuel', '2nd samuel'] },
  { id: 11, name: '1 Kings', testament: 'OT', chapters: 22, abbr: '1 Kgs', aliases: ['1kgs', '1ki', '1k', '1 kings', '1king', 'i kings'] },
  { id: 12, name: '2 Kings', testament: 'OT', chapters: 25, abbr: '2 Kgs', aliases: ['2kgs', '2ki', '2k', '2 kings', '2king', 'ii kings'] },
  { id: 13, name: '1 Chronicles', testament: 'OT', chapters: 29, abbr: '1 Chr', aliases: ['1chr', '1ch', '1chron', '1 chronicles', 'i chronicles'] },
  { id: 14, name: '2 Chronicles', testament: 'OT', chapters: 36, abbr: '2 Chr', aliases: ['2chr', '2ch', '2chron', '2 chronicles', 'ii chronicles'] },
  { id: 15, name: 'Ezra', testament: 'OT', chapters: 10, abbr: 'Ezra', aliases: ['ezra', 'ezr', 'ez'] },
  { id: 16, name: 'Nehemiah', testament: 'OT', chapters: 13, abbr: 'Neh', aliases: ['neh', 'ne', 'nehemiah'] },
  { id: 17, name: 'Esther', testament: 'OT', chapters: 10, abbr: 'Esth', aliases: ['esth', 'est', 'es', 'esther'] },
  { id: 18, name: 'Job', testament: 'OT', chapters: 42, abbr: 'Job', aliases: ['job', 'jb'] },
  { id: 19, name: 'Psalms', testament: 'OT', chapters: 150, abbr: 'Ps', aliases: ['ps', 'psa', 'psm', 'psalm', 'psalms', 'pslm'] },
  { id: 20, name: 'Proverbs', testament: 'OT', chapters: 31, abbr: 'Prov', aliases: ['prov', 'pro', 'prv', 'pr', 'proverbs'] },
  { id: 21, name: 'Ecclesiastes', testament: 'OT', chapters: 12, abbr: 'Eccl', aliases: ['eccl', 'ecc', 'ec', 'qoh', 'ecclesiastes'] },
  { id: 22, name: 'Song of Solomon', testament: 'OT', chapters: 8, abbr: 'Song', aliases: ['song', 'sos', 'so', 'cant', 'song of solomon', 'song of songs', 'canticles'] },
  { id: 23, name: 'Isaiah', testament: 'OT', chapters: 66, abbr: 'Isa', aliases: ['isa', 'is', 'isaiah'] },
  { id: 24, name: 'Jeremiah', testament: 'OT', chapters: 52, abbr: 'Jer', aliases: ['jer', 'je', 'jr', 'jeremiah'] },
  { id: 25, name: 'Lamentations', testament: 'OT', chapters: 5, abbr: 'Lam', aliases: ['lam', 'la', 'lamentations'] },
  { id: 26, name: 'Ezekiel', testament: 'OT', chapters: 48, abbr: 'Ezek', aliases: ['ezek', 'eze', 'ezk', 'ezekiel'] },
  { id: 27, name: 'Daniel', testament: 'OT', chapters: 12, abbr: 'Dan', aliases: ['dan', 'da', 'dn', 'daniel'] },
  { id: 28, name: 'Hosea', testament: 'OT', chapters: 14, abbr: 'Hos', aliases: ['hos', 'ho', 'hosea'] },
  { id: 29, name: 'Joel', testament: 'OT', chapters: 3, abbr: 'Joel', aliases: ['joel', 'jl', 'joe'] },
  { id: 30, name: 'Amos', testament: 'OT', chapters: 9, abbr: 'Amos', aliases: ['amos', 'am'] },
  { id: 31, name: 'Obadiah', testament: 'OT', chapters: 1, abbr: 'Obad', aliases: ['obad', 'ob', 'obadiah'] },
  { id: 32, name: 'Jonah', testament: 'OT', chapters: 4, abbr: 'Jonah', aliases: ['jonah', 'jon', 'jnh'] },
  { id: 33, name: 'Micah', testament: 'OT', chapters: 7, abbr: 'Mic', aliases: ['mic', 'mc', 'micah'] },
  { id: 34, name: 'Nahum', testament: 'OT', chapters: 3, abbr: 'Nah', aliases: ['nah', 'na', 'nahum'] },
  { id: 35, name: 'Habakkuk', testament: 'OT', chapters: 3, abbr: 'Hab', aliases: ['hab', 'hb', 'habakkuk'] },
  { id: 36, name: 'Zephaniah', testament: 'OT', chapters: 3, abbr: 'Zeph', aliases: ['zeph', 'zep', 'zp', 'zephaniah'] },
  { id: 37, name: 'Haggai', testament: 'OT', chapters: 2, abbr: 'Hag', aliases: ['hag', 'hg', 'haggai'] },
  { id: 38, name: 'Zechariah', testament: 'OT', chapters: 14, abbr: 'Zech', aliases: ['zech', 'zec', 'zc', 'zechariah'] },
  { id: 39, name: 'Malachi', testament: 'OT', chapters: 4, abbr: 'Mal', aliases: ['mal', 'ml', 'malachi'] },

  // New Testament (27)
  { id: 40, name: 'Matthew', testament: 'NT', chapters: 28, abbr: 'Matt', aliases: ['matt', 'mat', 'mt', 'matthew'] },
  { id: 41, name: 'Mark', testament: 'NT', chapters: 16, abbr: 'Mark', aliases: ['mark', 'mrk', 'mk', 'mr'] },
  { id: 42, name: 'Luke', testament: 'NT', chapters: 24, abbr: 'Luke', aliases: ['luke', 'luk', 'lk'] },
  { id: 43, name: 'John', testament: 'NT', chapters: 21, abbr: 'John', aliases: ['john', 'jhn', 'jn', 'joh'] },
  { id: 44, name: 'Acts', testament: 'NT', chapters: 28, abbr: 'Acts', aliases: ['acts', 'act', 'ac'] },
  { id: 45, name: 'Romans', testament: 'NT', chapters: 16, abbr: 'Rom', aliases: ['rom', 'ro', 'rm', 'romans'] },
  { id: 46, name: '1 Corinthians', testament: 'NT', chapters: 16, abbr: '1 Cor', aliases: ['1cor', '1co', '1 cor', '1 corinthians', 'i corinthians', '1st corinthians'] },
  { id: 47, name: '2 Corinthians', testament: 'NT', chapters: 13, abbr: '2 Cor', aliases: ['2cor', '2co', '2 cor', '2 corinthians', 'ii corinthians', '2nd corinthians'] },
  { id: 48, name: 'Galatians', testament: 'NT', chapters: 6, abbr: 'Gal', aliases: ['gal', 'ga', 'galatians'] },
  { id: 49, name: 'Ephesians', testament: 'NT', chapters: 6, abbr: 'Eph', aliases: ['eph', 'ep', 'ephes', 'ephesians'] },
  { id: 50, name: 'Philippians', testament: 'NT', chapters: 4, abbr: 'Phil', aliases: ['phil', 'php', 'pp', 'philippians'] },
  { id: 51, name: 'Colossians', testament: 'NT', chapters: 4, abbr: 'Col', aliases: ['col', 'co', 'colossians'] },
  { id: 52, name: '1 Thessalonians', testament: 'NT', chapters: 5, abbr: '1 Thess', aliases: ['1thess', '1th', '1 thess', '1 thessalonians', 'i thessalonians'] },
  { id: 53, name: '2 Thessalonians', testament: 'NT', chapters: 3, abbr: '2 Thess', aliases: ['2thess', '2th', '2 thess', '2 thessalonians', 'ii thessalonians'] },
  { id: 54, name: '1 Timothy', testament: 'NT', chapters: 6, abbr: '1 Tim', aliases: ['1tim', '1ti', '1 tim', '1 timothy', 'i timothy'] },
  { id: 55, name: '2 Timothy', testament: 'NT', chapters: 4, abbr: '2 Tim', aliases: ['2tim', '2ti', '2 tim', '2 timothy', 'ii timothy'] },
  { id: 56, name: 'Titus', testament: 'NT', chapters: 3, abbr: 'Titus', aliases: ['titus', 'tit', 'ti'] },
  { id: 57, name: 'Philemon', testament: 'NT', chapters: 1, abbr: 'Phlm', aliases: ['phlm', 'phm', 'pm', 'philemon'] },
  { id: 58, name: 'Hebrews', testament: 'NT', chapters: 13, abbr: 'Heb', aliases: ['heb', 'he', 'hebrews'] },
  { id: 59, name: 'James', testament: 'NT', chapters: 5, abbr: 'Jas', aliases: ['jas', 'jam', 'jm', 'james'] },
  { id: 60, name: '1 Peter', testament: 'NT', chapters: 5, abbr: '1 Pet', aliases: ['1pet', '1pe', '1pt', '1 pet', '1 peter', 'i peter'] },
  { id: 61, name: '2 Peter', testament: 'NT', chapters: 3, abbr: '2 Pet', aliases: ['2pet', '2pe', '2pt', '2 pet', '2 peter', 'ii peter'] },
  { id: 62, name: '1 John', testament: 'NT', chapters: 5, abbr: '1 John', aliases: ['1john', '1jn', '1jhn', '1jn', '1 john', 'i john'] },
  { id: 63, name: '2 John', testament: 'NT', chapters: 1, abbr: '2 John', aliases: ['2john', '2jn', '2jhn', '2 john', 'ii john'] },
  { id: 64, name: '3 John', testament: 'NT', chapters: 1, abbr: '3 John', aliases: ['3john', '3jn', '3jhn', '3 john', 'iii john'] },
  { id: 65, name: 'Jude', testament: 'NT', chapters: 1, abbr: 'Jude', aliases: ['jude', 'jud', 'jd'] },
  { id: 66, name: 'Revelation', testament: 'NT', chapters: 22, abbr: 'Rev', aliases: ['rev', 'rv', 're', 'revelation', 'revelations', 'apoc'] }
]

export function getBookById(bookId: number): BibleBookMeta | undefined {
  return BIBLE_BOOKS.find((b) => b.id === bookId)
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function matchBookExactOrAlias(rawName: string): BibleBookMeta | undefined {
  const token = normalizeToken(rawName)
  if (!token) return undefined
  for (const book of BIBLE_BOOKS) {
    if (normalizeToken(book.name) === token) return book
    if (normalizeToken(book.abbr) === token) return book
    if (book.aliases.some((alias) => normalizeToken(alias) === token)) return book
  }
  return undefined
}

export function findBookSuggestions(rawQuery: string, limit = 6): BibleBookMeta[] {
  const token = normalizeToken(rawQuery)
  if (!token) return []
  const prefixMatches: BibleBookMeta[] = []
  const containsMatches: BibleBookMeta[] = []

  for (const book of BIBLE_BOOKS) {
    const normName = normalizeToken(book.name)
    const normAliases = book.aliases.map(normalizeToken)
    if (normName.startsWith(token) || normAliases.some((a) => a.startsWith(token))) {
      prefixMatches.push(book)
    } else if (normName.includes(token)) {
      containsMatches.push(book)
    }
  }
  return [...prefixMatches, ...containsMatches].slice(0, limit)
}
