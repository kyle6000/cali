import React, { useEffect, useState } from 'react'
import { BookOpen, Copy, FilePlus2, Plus, Radio, Search, Upload, X } from 'lucide-react'
import type { AppState, BibleLookupResult, BibleVerse } from '@shared/types'
import { formatVersesForCopy, makeSelectionLabel } from '../utils/bibleFormat'

export interface QuickBibleTarget {
  targetItemId?: string | null
  targetSlideId?: string | null
  targetSectionId?: string | null
  label?: string
}

interface QuickBibleModalProps {
  open: boolean
  state: AppState
  target?: QuickBibleTarget | null
  onStateChange: (next: AppState) => void
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void
  onClose: () => void
}

export const QuickBibleModal: React.FC<QuickBibleModalProps> = ({
  open,
  state,
  target,
  onStateChange,
  onToast,
  onClose
}) => {
  const { bibleConfig, bibleTranslations } = state
  const activeTranslation =
    bibleTranslations.find((t) => t.id === bibleConfig.activeTranslationId) ??
    bibleTranslations[0] ??
    null

  const [query, setQuery] = useState('')
  const [matchedVerses, setMatchedVerses] = useState<BibleVerse[]>([])
  const [matchedLabel, setMatchedLabel] = useState('')
  const [keywordHits, setKeywordHits] = useState<Extract<BibleLookupResult, { kind: 'keyword' }>['hits']>([])
  const [statusMsg, setStatusMsg] = useState('')

  useEffect(() => {
    if (open) {
      setQuery('')
      setMatchedVerses([])
      setMatchedLabel('')
      setKeywordHits([])
      setStatusMsg('')
    }
  }, [open])

  if (!open) return null

  const runLookup = async (raw: string): Promise<void> => {
    if (!activeTranslation || !raw.trim()) return
    const res = await window.presenterAPI.bibleLookup(activeTranslation.id, raw.trim())
    if (res.kind === 'reference') {
      const selected = res.verses.filter(
        (v) => v.verse >= res.verseStart && v.verse <= res.verseEnd
      )
      setMatchedVerses(selected)
      setMatchedLabel(makeSelectionLabel(selected))
      setKeywordHits([])
      setStatusMsg('')
    } else if (res.kind === 'keyword') {
      setMatchedVerses([])
      setMatchedLabel('')
      setKeywordHits(res.hits.slice(0, 12))
      setStatusMsg(res.hits.length === 0 ? `No results for "${raw.trim()}"` : '')
    } else {
      setMatchedVerses([])
      setMatchedLabel('')
      setKeywordHits([])
      setStatusMsg(res.reason || 'No match found.')
    }
  }

  const handleCopy = async (): Promise<void> => {
    if (!activeTranslation || matchedVerses.length === 0) return
    const text = formatVersesForCopy(
      matchedVerses,
      matchedLabel,
      activeTranslation.abbreviation,
      bibleConfig.copyFormat
    )
    await window.presenterAPI.bibleCopyText(text)
    onToast(`Copied ${matchedLabel} (${activeTranslation.abbreviation})`, 'success')
  }

  const handleInsert = async (mode: 'fill-empty' | 'append-slides' | 'send-live'): Promise<void> => {
    if (!activeTranslation || matchedVerses.length === 0) return
    const res = await window.presenterAPI.bibleInsertToSlide({
      targetMode: mode,
      targetItemId: target?.targetItemId ?? state.activeItemId,
      targetSlideId: mode === 'fill-empty' ? target?.targetSlideId : undefined,
      targetSectionId: mode === 'append-slides' ? target?.targetSectionId : undefined,
      verses: matchedVerses,
      referenceLabel: matchedLabel,
      translationAbbr: activeTranslation.abbreviation,
      splitMode: bibleConfig.splitMode,
      includeTranslationInSlide: bibleConfig.includeTranslationInSlide,
      includeVerseNumbers: bibleConfig.includeVerseNumbers
    })
    if (res.ok && res.state) {
      onStateChange(res.state)
      onToast(
        mode === 'send-live'
          ? `Live: ${matchedLabel} (${activeTranslation.abbreviation})`
          : `Inserted ${matchedLabel}`,
        'success'
      )
      onClose()
    } else {
      onToast(res.error || 'Could not insert scripture.', 'error')
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && matchedVerses.length > 0) {
      e.preventDefault()
      void handleInsert(target?.targetSlideId ? 'fill-empty' : 'append-slides')
    } else if (e.key.toLowerCase() === 'c' && (e.ctrlKey || e.metaKey) && e.shiftKey && matchedVerses.length > 0) {
      e.preventDefault()
      void handleCopy()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-[12vh] backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={handleKeyDown}
    >
      <div
        className="w-[580px] max-w-[92vw] rounded-xl border border-studio-border bg-[#16161A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-studio-border bg-[#111114] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-white">
            <BookOpen className="h-3.5 w-3.5 text-indigo-400" />
            <span>Quick Scripture Lookup</span>
            {target?.label && (
              <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-indigo-300">
                → {target.label}
              </span>
            )}
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {!activeTranslation ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-[12px] text-zinc-400">
              No offline Bible translation imported yet. Import JSON, Zefania XML, OpenSong XML, or OSIS XML to use Quick Lookup.
            </p>
            <button
              type="button"
              onClick={async () => {
                const res = await window.presenterAPI.bibleImportTranslation()
                if (res.ok && res.translation) {
                  const fresh = await window.presenterAPI.getInitialState()
                  onStateChange(fresh)
                  onToast(`Imported ${res.translation.abbreviation}`, 'success')
                } else if (res.error) {
                  onToast(res.error, 'error')
                }
              }}
              className="inline-flex items-center gap-1.5 rounded bg-studio-active px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
            >
              <Upload className="h-3.5 w-3.5" />
              Import Bible Translation…
            </button>
          </div>
        ) : (
          <div className="p-3 space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void runLookup(query)
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., jn 3 16, ps 23:1-6, rom 8:28, or keyword..."
                  className="w-full rounded border border-studio-border bg-studio-chrome py-1.5 pl-8 pr-3 text-[12px] text-white placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <select
                value={activeTranslation.id}
                onChange={(e) =>
                  void window.presenterAPI
                    .bibleSaveConfig({ activeTranslationId: e.target.value })
                    .then(onStateChange)
                }
                className="rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] font-semibold text-white"
              >
                {bibleTranslations.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.abbreviation}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded bg-studio-active px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
              >
                Find
              </button>
            </form>

            {statusMsg && <p className="text-[11px] text-zinc-500 px-1">{statusMsg}</p>}

            {keywordHits.length > 0 && (
              <div className="studio-scroll max-h-[220px] overflow-y-auto space-y-1">
                {keywordHits.map((hit) => (
                  <button
                    key={`${hit.bookId}-${hit.chapter}-${hit.verse}`}
                    type="button"
                    onClick={() => {
                      const v: BibleVerse = {
                        bookId: hit.bookId,
                        chapter: hit.chapter,
                        verse: hit.verse,
                        text: hit.text
                      }
                      setMatchedVerses([v])
                      setMatchedLabel(`${hit.bookName} ${hit.chapter}:${hit.verse}`)
                      setKeywordHits([])
                    }}
                    className="w-full rounded border border-studio-border bg-studio-chrome px-2.5 py-1.5 text-left hover:border-indigo-500/60"
                  >
                    <div className="text-[10px] font-bold text-indigo-400">
                      {hit.bookName} {hit.chapter}:{hit.verse}
                    </div>
                    <div className="truncate text-[11.5px] text-zinc-200">{hit.text}</div>
                  </button>
                ))}
              </div>
            )}

            {matchedVerses.length > 0 && (
              <div className="space-y-2.5">
                <div className="rounded-md border border-[#4E52B5]/60 bg-[#4E52B5]/10 p-3 max-h-[200px] overflow-y-auto studio-scroll">
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                      {matchedLabel} · {activeTranslation.abbreviation}
                    </span>
                    <span className="text-[9.5px] text-zinc-500">{matchedVerses.length} verse(s)</span>
                  </div>
                  <p className="text-[12.5px] leading-relaxed text-white">
                    {matchedVerses.map((v) => `${v.verse} ${v.text}`).join(' ')}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-zinc-500">
                    Enter: find · Ctrl+Enter: insert · Esc: close
                  </span>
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
                      onClick={() => void handleInsert('fill-empty')}
                      className="flex items-center gap-1 rounded bg-studio-active px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                    >
                      <FilePlus2 className="h-3 w-3" />
                      {target?.targetSlideId ? 'Insert Here' : 'Insert Empty Slide'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleInsert('append-slides')}
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-studio-hover"
                    >
                      <Plus className="h-3 w-3" />
                      Add Slides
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
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
