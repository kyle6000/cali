import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Search,
  Copy,
  Radio,
  Plus,
  FilePlus2,
  ChevronLeft,
  ChevronRight,
  Upload,
  Trash2,
  X,
  Clock
} from 'lucide-react'
import type {
  AppState,
  BibleCopyFormat,
  BibleLookupResult,
  BibleSplitMode,
  BibleVerse
} from '@shared/types'
import { BIBLE_BOOKS, getBookById } from '@shared/bibleBooks'
import { formatVersesForCopy, makeSelectionLabel } from '../utils/bibleFormat'

interface BibleViewProps {
  state: AppState
  onStateChange: (next: AppState) => void
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void
}

const POPULAR_PUBLIC_DOMAIN = [
  { abbr: 'KJV', name: 'King James Version' },
  { abbr: 'WEB', name: 'World English Bible' },
  { abbr: 'ASV', name: 'American Standard Version (1901)' },
  { abbr: 'BBE', name: 'Bible in Basic English' },
  { abbr: 'YLT', name: "Young's Literal Translation" },
  { abbr: 'ADB', name: 'Ang Dating Biblia (1905)' }
]

export const BibleView: React.FC<BibleViewProps> = ({ state, onStateChange, onToast }) => {
  const { bibleConfig, bibleTranslations } = state
  const activeTranslation =
    bibleTranslations.find((t) => t.id === bibleConfig.activeTranslationId) ??
    bibleTranslations[0] ??
    null
  const compareTranslation =
    bibleTranslations.find((t) => t.id === bibleConfig.compareTranslationId) ?? null

  const [query, setQuery] = useState('')
  const [testament, setTestament] = useState<'OT' | 'NT'>('NT')
  const [bookFilter, setBookFilter] = useState('')
  const [selectedBookId, setSelectedBookId] = useState<number>(43) // John
  const [selectedChapter, setSelectedChapter] = useState<number>(3)
  const [verses, setVerses] = useState<BibleVerse[]>([])
  const [compareVerses, setCompareVerses] = useState<BibleVerse[]>([])
  const [selectedRange, setSelectedRange] = useState<{ start: number; end: number } | null>(null)
  const [keywordResult, setKeywordResult] = useState<Extract<BibleLookupResult, { kind: 'keyword' }> | null>(null)
  const [showManageModal, setShowManageModal] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const verseRefs = useRef<Record<number, HTMLButtonElement | null>>({})

  const activeBook = getBookById(selectedBookId) ?? BIBLE_BOOKS[42]

  useEffect(() => {
    searchInputRef.current?.focus()
  }, [])

  // Load chapter verses whenever translation/book/chapter changes
  useEffect(() => {
    if (!activeTranslation) {
      setVerses([])
      return
    }
    let cancelled = false
    void window.presenterAPI
      .bibleGetChapter(activeTranslation.id, selectedBookId, selectedChapter)
      .then((rows) => {
        if (!cancelled) setVerses(rows)
      })
    return () => {
      cancelled = true
    }
  }, [activeTranslation?.id, selectedBookId, selectedChapter])

  // Load optional side-by-side comparison chapter
  useEffect(() => {
    if (!compareTranslation) {
      setCompareVerses([])
      return
    }
    let cancelled = false
    void window.presenterAPI
      .bibleGetChapter(compareTranslation.id, selectedBookId, selectedChapter)
      .then((rows) => {
        if (!cancelled) setCompareVerses(rows)
      })
    return () => {
      cancelled = true
    }
  }, [compareTranslation?.id, selectedBookId, selectedChapter])

  // Auto-scroll highlighted verse into view
  useEffect(() => {
    if (selectedRange) {
      const el = verseRefs.current[selectedRange.start]
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [selectedRange, verses.length])

  const filteredBooks = useMemo(() => {
    const term = bookFilter.trim().toLowerCase()
    return BIBLE_BOOKS.filter(
      (b) =>
        b.testament === testament &&
        (!term || b.name.toLowerCase().includes(term) || b.abbr.toLowerCase().includes(term))
    )
  }, [testament, bookFilter])

  const selectedVerses = useMemo(() => {
    if (!selectedRange) return []
    return verses.filter((v) => v.verse >= selectedRange.start && v.verse <= selectedRange.end)
  }, [verses, selectedRange])

  const activePlan = state.servicePlans.find((p) => p.id === state.activePlanId) ?? null
  const activeItem = activePlan?.items.find((i) => i.id === state.activeItemId) ?? null
  const hasEmptySlideInActiveItem = useMemo(() => {
    if (!activeItem) return false
    return activeItem.groups.some((g) =>
      g.slides.some((s) => s.kind === 'blank' || (s.kind === 'lyric' && s.lines.every((l) => !l.trim())))
    )
  }, [activeItem])

  const pushRecentRef = (bookId: number, chapter: number, vStart: number, vEnd: number): void => {
    if (!activeTranslation) return
    const book = getBookById(bookId)
    if (!book) return
    const label = vStart === vEnd ? `${book.name} ${chapter}:${vStart}` : `${book.name} ${chapter}:${vStart}–${vEnd}`
    const next = [
      { translationId: activeTranslation.id, bookId, chapter, verseStart: vStart, verseEnd: vEnd, label, timestamp: Date.now() },
      ...bibleConfig.recentRefs.filter((r) => r.label !== label)
    ].slice(0, 15)
    void window.presenterAPI.bibleSaveConfig({ recentRefs: next }).then(onStateChange)
  }

  const handleLookupSubmit = async (e?: React.FormEvent): Promise<void> => {
    e?.preventDefault()
    if (!activeTranslation || !query.trim()) return
    const res = await window.presenterAPI.bibleLookup(activeTranslation.id, query.trim())
    if (res.kind === 'reference') {
      setKeywordResult(null)
      setSelectedBookId(res.bookId)
      setSelectedChapter(res.chapter)
      const book = getBookById(res.bookId)
      if (book) setTestament(book.testament)
      setSelectedRange({ start: res.verseStart, end: res.verseEnd })
      pushRecentRef(res.bookId, res.chapter, res.verseStart, res.verseEnd)
    } else if (res.kind === 'keyword') {
      setKeywordResult(res)
    } else {
      onToast(res.reason || 'No match found.', 'info')
    }
  }

  const handleVerseClick = (verseNum: number, shiftKey: boolean): void => {
    if (shiftKey && selectedRange) {
      const start = Math.min(selectedRange.start, verseNum)
      const end = Math.max(selectedRange.start, verseNum)
      setSelectedRange({ start, end })
      pushRecentRef(selectedBookId, selectedChapter, start, end)
    } else {
      setSelectedRange({ start: verseNum, end: verseNum })
      pushRecentRef(selectedBookId, selectedChapter, verseNum, verseNum)
    }
  }

  const handleCopy = async (): Promise<void> => {
    if (!activeTranslation || selectedVerses.length === 0) return
    const label = makeSelectionLabel(selectedVerses)
    const text = formatVersesForCopy(
      selectedVerses,
      label,
      activeTranslation.abbreviation,
      bibleConfig.copyFormat
    )
    await window.presenterAPI.bibleCopyText(text)
    onToast(`Copied ${label} (${activeTranslation.abbreviation})`, 'success')
  }

  const handleInsert = async (targetMode: 'fill-empty' | 'append-slides' | 'new-item' | 'send-live'): Promise<void> => {
    if (!activeTranslation || selectedVerses.length === 0) return
    const label = makeSelectionLabel(selectedVerses)
    const res = await window.presenterAPI.bibleInsertToSlide({
      targetMode,
      targetItemId: activeItem?.id ?? null,
      verses: selectedVerses,
      referenceLabel: label,
      translationAbbr: activeTranslation.abbreviation,
      splitMode: bibleConfig.splitMode,
      includeTranslationInSlide: bibleConfig.includeTranslationInSlide,
      includeVerseNumbers: bibleConfig.includeVerseNumbers
    })
    if (res.ok && res.state) {
      onStateChange(res.state)
      if (targetMode === 'send-live') {
        onToast(`Live: ${label} (${activeTranslation.abbreviation})`, 'success')
      } else if (targetMode === 'fill-empty') {
        onToast(`Inserted ${label} into slide`, 'success')
      } else if (targetMode === 'new-item') {
        onToast(`Created "${label}" in plan`, 'success')
      } else {
        onToast(`Added ${res.insertedCount} slide(s) for ${label}`, 'success')
      }
    } else {
      onToast(res.error || 'Could not insert scripture.', 'error')
    }
  }

  const handleImportTranslation = async (): Promise<void> => {
    const res = await window.presenterAPI.bibleImportTranslation()
    if (res.canceled) return
    if (res.ok && res.translation) {
      const next = await window.presenterAPI.getInitialState()
      onStateChange(next)
      onToast(`Imported ${res.translation.abbreviation} (${res.translation.verseCount.toLocaleString()} verses)`, 'success')
    } else {
      onToast(res.error || 'Failed to import Bible file.', 'error')
    }
  }

  const handleDeleteTranslation = async (id: string, abbr: string): Promise<void> => {
    const res = await window.presenterAPI.bibleDeleteTranslation(id)
    if (res.ok) {
      onStateChange(res.state)
      onToast(`Removed imported ${abbr}`, 'info')
    } else {
      onToast(res.error || 'Could not remove translation.', 'error')
    }
  }

  const selectionLabel = selectedVerses.length > 0 ? makeSelectionLabel(selectedVerses) : ''

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-studio-canvas">
      {/* Top Command Bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-studio-border bg-[#121215] px-3 py-2 shrink-0">
        <form onSubmit={(e) => void handleLookupSubmit(e)} className="flex flex-1 min-w-[240px] items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type verse or phrase (e.g., John 3:16-18, Rom 8:28, shepherd)..."
              className="w-full rounded border border-studio-border bg-studio-chrome py-1.5 pl-8 pr-3 text-[12px] text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={!activeTranslation}
            className="rounded bg-studio-active px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-40"
          >
            Go
          </button>
        </form>

        <select
          value={activeTranslation?.id ?? ''}
          onChange={(e) => {
            if (e.target.value === '__manage__') {
              setShowManageModal(true)
              return
            }
            void window.presenterAPI.bibleSaveConfig({ activeTranslationId: e.target.value || null }).then(onStateChange)
          }}
          className="rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] font-semibold text-white focus:border-indigo-500 focus:outline-none"
          title="Active translation"
        >
          {bibleTranslations.length === 0 && <option value="">No Translations</option>}
          {bibleTranslations.map((t) => (
            <option key={t.id} value={t.id}>
              {t.abbreviation} — {t.name}
            </option>
          ))}
          <option value="__manage__">Manage / Import…</option>
        </select>

        {bibleTranslations.length > 1 && (
          <select
            value={bibleConfig.compareTranslationId ?? ''}
            onChange={(e) => {
              void window.presenterAPI
                .bibleSaveConfig({ compareTranslationId: e.target.value || null })
                .then(onStateChange)
            }}
            className="rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] text-zinc-300 focus:border-indigo-500 focus:outline-none"
            title="Side-by-side compare translation"
          >
            <option value="">No Compare</option>
            {bibleTranslations
              .filter((t) => t.id !== activeTranslation?.id)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  Compare: {t.abbreviation}
                </option>
              ))}
          </select>
        )}

        <select
          value={bibleConfig.copyFormat}
          onChange={(e) =>
            void window.presenterAPI
              .bibleSaveConfig({ copyFormat: e.target.value as BibleCopyFormat })
              .then(onStateChange)
          }
          className="rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] text-zinc-300 focus:border-indigo-500 focus:outline-none"
          title="Copy format"
        >
          <option value="text-ref">Copy: "Text" — Ref</option>
          <option value="ref-text">Copy: Ref + Text</option>
          <option value="text-only">Copy: Text Only</option>
          <option value="numbered">Copy: Numbered</option>
        </select>

        <button
          type="button"
          onClick={() => setShowManageModal(true)}
          className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-studio-hover"
        >
          <Upload className="h-3 w-3" />
          Translations
        </button>
      </div>

      {/* Recent History Chips */}
      {bibleConfig.recentRefs.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-studio-border bg-[#0F0F12] px-3 py-1.5 shrink-0 studio-scroll">
          <Clock className="h-3 w-3 shrink-0 text-zinc-500" />
          {bibleConfig.recentRefs.map((ref) => (
            <button
              key={ref.label}
              type="button"
              onClick={() => {
                setKeywordResult(null)
                setSelectedBookId(ref.bookId)
                setSelectedChapter(ref.chapter)
                const book = getBookById(ref.bookId)
                if (book) setTestament(book.testament)
                setSelectedRange({ start: ref.verseStart, end: ref.verseEnd })
              }}
              className="shrink-0 rounded-full border border-studio-border bg-studio-chrome px-2.5 py-0.5 text-[10px] font-medium text-zinc-300 hover:border-indigo-500/60 hover:text-white"
            >
              {ref.label}
            </button>
          ))}
        </div>
      )}

      {/* Main Content */}
      {bibleTranslations.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <div className="max-w-lg rounded-xl border border-studio-border bg-studio-sidebar p-6 space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-studio-active/20 text-indigo-400">
              <BookOpen className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-white">No Offline Bible Translations Installed</h2>
              <p className="mt-1 text-[12px] text-zinc-400 leading-relaxed">
                This app stays 100% offline with zero stubbed or copyrighted text. Import a local Bible file (<strong>JSON</strong>, <strong>Zefania XML</strong>, <strong>OpenSong XML</strong>, or <strong>OSIS XML</strong>) to unlock instant scripture lookup, search, copy, and slide projection.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-left text-[10.5px]">
              {POPULAR_PUBLIC_DOMAIN.map((t) => (
                <div key={t.abbr} className="rounded border border-studio-border bg-studio-chrome px-2.5 py-1.5">
                  <span className="font-bold text-indigo-300">{t.abbr}</span>
                  <span className="ml-1.5 text-zinc-400">{t.name}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleImportTranslation()}
              className="inline-flex items-center gap-2 rounded bg-studio-active px-4 py-2 text-[12px] font-semibold text-white hover:opacity-90"
            >
              <Upload className="h-4 w-4" />
              Import Bible Translation…
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Rail: Book & Chapter Navigator */}
          <div className="flex w-[220px] shrink-0 flex-col border-r border-studio-border bg-studio-sidebar">
            <div className="p-2 border-b border-studio-border space-y-1.5">
              <div className="grid grid-cols-2 gap-1 rounded border border-studio-border bg-studio-chrome p-0.5">
                {(['OT', 'NT'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTestament(t)}
                    className={`rounded py-0.5 text-[10.5px] font-bold transition-colors ${
                      testament === t ? 'bg-studio-active text-white' : 'text-zinc-500 hover:text-zinc-200'
                    }`}
                  >
                    {t === 'OT' ? 'Old Test.' : 'New Test.'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={bookFilter}
                onChange={(e) => setBookFilter(e.target.value)}
                placeholder="Filter book…"
                className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="studio-scroll flex-1 overflow-y-auto p-1 space-y-0.5">
              {filteredBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => {
                    setKeywordResult(null)
                    setSelectedBookId(book.id)
                    setSelectedChapter(1)
                    setSelectedRange(null)
                  }}
                  className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-[11px] transition-colors ${
                    book.id === selectedBookId
                      ? 'bg-studio-active font-semibold text-white'
                      : 'text-zinc-300 hover:bg-studio-panel'
                  }`}
                >
                  <span className="truncate">{book.name}</span>
                  <span className="text-[9.5px] opacity-60 tabular-nums">{book.chapters}</span>
                </button>
              ))}
            </div>

            {/* Chapter Grid */}
            <div className="border-t border-studio-border p-2 max-h-[160px] overflow-y-auto studio-scroll">
              <div className="mb-1 text-[9.5px] font-bold uppercase tracking-wider text-zinc-500">
                {activeBook.name} · Chapters
              </div>
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: activeBook.chapters }, (_, i) => i + 1).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setKeywordResult(null)
                      setSelectedChapter(ch)
                      setSelectedRange(null)
                    }}
                    className={`rounded py-0.5 text-[10px] font-semibold tabular-nums transition-colors ${
                      ch === selectedChapter
                        ? 'bg-studio-active text-white'
                        : 'bg-studio-chrome text-zinc-400 hover:bg-studio-panel hover:text-white'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right Reader / Search Hits */}
          <div className="flex flex-1 min-w-0 flex-col">
            {keywordResult ? (
              <div className="studio-scroll flex-1 overflow-y-auto p-4 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-studio-border">
                  <span className="text-[12px] font-semibold text-white">
                    Search results for &ldquo;{keywordResult.query}&rdquo; ({keywordResult.hits.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setKeywordResult(null)}
                    className="text-[11px] text-indigo-400 hover:text-indigo-300"
                  >
                    Back to Chapter
                  </button>
                </div>
                {keywordResult.hits.length === 0 ? (
                  <p className="py-10 text-center text-[12px] text-zinc-500">
                    No matching verses found in {activeTranslation?.abbreviation}.
                  </p>
                ) : (
                  keywordResult.hits.map((hit) => (
                    <button
                      key={`${hit.bookId}-${hit.chapter}-${hit.verse}`}
                      type="button"
                      onClick={() => {
                        setKeywordResult(null)
                        setSelectedBookId(hit.bookId)
                        setSelectedChapter(hit.chapter)
                        const b = getBookById(hit.bookId)
                        if (b) setTestament(b.testament)
                        setSelectedRange({ start: hit.verse, end: hit.verse })
                        pushRecentRef(hit.bookId, hit.chapter, hit.verse, hit.verse)
                      }}
                      className="w-full rounded border border-studio-border bg-studio-sidebar px-3 py-2 text-left hover:border-indigo-500/60"
                    >
                      <div className="text-[10.5px] font-bold text-indigo-400">
                        {hit.bookName} {hit.chapter}:{hit.verse}
                      </div>
                      <p className="mt-0.5 text-[12px] text-zinc-200">{hit.text}</p>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <>
                {/* Sticky Passage Header */}
                <div className="flex items-center justify-between border-b border-studio-border bg-[#121215] px-4 py-2 shrink-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[13px] font-bold uppercase tracking-wider text-white">
                      {selectionLabel || `${activeBook.name} ${selectedChapter}`}
                    </h2>
                    <span className="rounded bg-studio-active/25 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-300">
                      {activeTranslation?.abbreviation}
                    </span>
                    {compareTranslation && (
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9.5px] font-bold text-zinc-300">
                        vs {compareTranslation.abbreviation}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={selectedChapter <= 1}
                      onClick={() => {
                        setSelectedChapter((c) => Math.max(1, c - 1))
                        setSelectedRange(null)
                      }}
                      className="rounded border border-studio-border bg-studio-panel p-1 text-zinc-300 hover:text-white disabled:opacity-30"
                      title="Previous Chapter"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedChapter >= activeBook.chapters}
                      onClick={() => {
                        setSelectedChapter((c) => Math.min(activeBook.chapters, c + 1))
                        setSelectedRange(null)
                      }}
                      className="rounded border border-studio-border bg-studio-panel p-1 text-zinc-300 hover:text-white disabled:opacity-30"
                      title="Next Chapter"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Verse List */}
                <div className="studio-scroll flex-1 overflow-y-auto p-3 space-y-1">
                  <p className="px-2 pb-1 text-[10px] text-zinc-500">
                    Click a verse to select. <kbd className="rounded bg-zinc-800 px-1 text-zinc-300">Shift+Click</kbd> to select a range.
                  </p>
                  {verses.map((v) => {
                    const isSelected =
                      selectedRange !== null &&
                      v.verse >= selectedRange.start &&
                      v.verse <= selectedRange.end
                    const cmp = compareTranslation
                      ? compareVerses.find((c) => c.verse === v.verse)
                      : undefined
                    return (
                      <button
                        key={v.verse}
                        ref={(el) => {
                          verseRefs.current[v.verse] = el
                        }}
                        type="button"
                        onClick={(e) => handleVerseClick(v.verse, e.shiftKey)}
                        className={`w-full rounded border px-3 py-2 text-left transition-colors ${
                          isSelected
                            ? 'border-[#4E52B5] bg-[#4E52B5]/20'
                            : 'border-transparent hover:bg-studio-panel/50'
                        }`}
                      >
                        <div className={`grid gap-4 ${compareTranslation ? 'grid-cols-2' : 'grid-cols-1'}`}>
                          <div className="text-[12.5px] leading-relaxed text-zinc-100">
                            <span className="mr-2 text-[10.5px] font-bold text-indigo-400 tabular-nums">
                              {v.verse}
                            </span>
                            {v.text}
                          </div>
                          {compareTranslation && (
                            <div className="text-[12.5px] leading-relaxed text-zinc-300 border-l border-studio-border pl-4">
                              <span className="mr-2 text-[10px] font-bold text-zinc-500">
                                {compareTranslation.abbreviation}
                              </span>
                              {cmp?.text ?? '—'}
                            </div>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </>
            )}

            {/* Sticky Action Bar when 1+ verses are selected */}
            {selectedVerses.length > 0 && activeTranslation && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border bg-[#141418] px-3 py-2 shrink-0">
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="font-bold text-white">{selectionLabel}</span>
                  <span className="text-zinc-500">· {selectedVerses.length}v</span>
                  <select
                    value={bibleConfig.splitMode}
                    onChange={(e) =>
                      void window.presenterAPI
                        .bibleSaveConfig({ splitMode: e.target.value as BibleSplitMode })
                        .then(onStateChange)
                    }
                    className="rounded border border-studio-border bg-studio-chrome px-1.5 py-0.5 text-[10px] text-zinc-300"
                  >
                    <option value="max-lines">Auto-Split</option>
                    <option value="per-verse">Per Verse</option>
                    <option value="single-slide">1 Slide</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-studio-hover"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleInsert(hasEmptySlideInActiveItem ? 'fill-empty' : 'append-slides')}
                    className="flex items-center gap-1 rounded bg-studio-active px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                  >
                    <FilePlus2 className="h-3 w-3" />
                    {hasEmptySlideInActiveItem ? 'Put in Empty Slide' : 'Add as Slide(s)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleInsert('new-item')}
                    className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-studio-hover"
                  >
                    <Plus className="h-3 w-3" />
                    Add to Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleInsert('send-live')}
                    className="flex items-center gap-1 rounded border border-emerald-500/60 bg-emerald-600/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/30"
                  >
                    <Radio className="h-3 w-3" />
                    Go Live
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Translations Manager Modal */}
      {showManageModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setShowManageModal(false)}
        >
          <div
            className="w-[520px] max-w-[92vw] rounded-lg border border-studio-border bg-[#16161A] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-studio-border bg-[#111114] px-4 py-3">
              <h3 className="text-[13px] font-semibold text-white">Manage Bible Translations</h3>
              <button type="button" onClick={() => setShowManageModal(false)} className="text-zinc-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] text-zinc-400">
                  Import JSON, Zefania XML, OpenSong XML, or OSIS XML files.
                </p>
                <button
                  type="button"
                  onClick={() => void handleImportTranslation()}
                  className="flex items-center gap-1.5 rounded bg-studio-active px-3 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                >
                  <Upload className="h-3 w-3" />
                  Import…
                </button>
              </div>
              <div className="space-y-1.5 max-h-[260px] overflow-y-auto studio-scroll">
                {bibleTranslations.length === 0 ? (
                  <p className="py-6 text-center text-[11px] text-zinc-500">
                    No translations loaded yet.
                  </p>
                ) : (
                  bibleTranslations.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded border border-studio-border bg-studio-chrome px-3 py-2"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-indigo-300">{t.abbreviation}</span>
                          <span className="text-[11px] font-medium text-white">{t.name}</span>
                          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-zinc-400">
                            {t.source}
                          </span>
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {t.bookCount} books · {t.verseCount.toLocaleString()} verses · {t.language}
                        </div>
                      </div>
                      {t.source === 'imported' && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteTranslation(t.id, t.abbreviation)}
                          title="Delete imported copy (source file untouched)"
                          className="rounded p-1 text-zinc-500 hover:bg-red-500/20 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
