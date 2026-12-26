import React, { useEffect, useMemo, useState } from 'react'
import {
  Wand2,
  X,
  Shuffle,
  Film,
  Sparkles,
  Upload,
  Check
} from 'lucide-react'
import type {
  AppState,
  LiveState,
  MediaAsset,
  ServiceItem,
  ServicePlan,
  Slide,
  SlideBackgroundConfig
} from '@shared/types'
import { DEFAULT_SLIDE_STYLE } from '@shared/types'
import {
  autoMatchSectionBackgrounds,
  parseFullLyrics,
  type LyricSplitMode
} from '@shared/lyricParser'
import { getPresetClassName } from '../utils/media'
import { SlideStage } from './SlideStage'
import { MediaPickerModal } from './MediaPickerModal'

type AutoBgMode = 'none' | 'single' | 'auto-match' | 'rotate'
type DestinationMode = 'replace' | 'append' | 'new-item'

interface AutoSlidesModalProps {
  open: boolean
  state: AppState
  activePlan: ServicePlan | null
  activeItem: ServiceItem | null
  initialText?: string
  onClose: () => void
  onImportMedia: () => void
  onDeleteMedia: (mediaId: string) => void
  onCommit: (
    nextPlans: ServicePlan[],
    options: {
      newItemId?: string
      newPlanId?: string
      toastMessage: string
    }
  ) => void
}

export const AutoSlidesModal: React.FC<AutoSlidesModalProps> = ({
  open,
  state,
  activePlan,
  activeItem,
  initialText = '',
  onClose,
  onImportMedia,
  onDeleteMedia,
  onCommit
}) => {
  const usableMedia = useMemo(
    () =>
      state.mediaLibrary.filter(
        (m) => !m.missing && (m.type === 'gradient' || m.type === 'gif' || m.type === 'video')
      ),
    [state.mediaLibrary]
  )

  const [rawText, setRawText] = useState('')
  const [splitMode, setSplitMode] = useState<LyricSplitMode>('blank-lines')
  const [linesPerSlide, setLinesPerSlide] = useState(4)
  const [stripChords, setStripChords] = useState(true)
  const [uppercase, setUppercase] = useState(false)
  const [reuseRepeatedMarkers, setReuseRepeatedMarkers] = useState(true)
  const [includeBlankEndSlide, setIncludeBlankEndSlide] = useState(false)

  // Auto Background Media state
  const [bgMode, setBgMode] = useState<AutoBgMode>(usableMedia.length > 0 ? 'auto-match' : 'none')
  const [singleBgId, setSingleBgId] = useState<string | null>(usableMedia[0]?.id ?? null)
  const [shuffleSeed, setShuffleSeed] = useState(0)
  const [sectionOverrides, setSectionOverrides] = useState<Record<number, string | null>>({})
  const [rotateIds, setRotateIds] = useState<string[]>([])
  const [rotateUnit, setRotateUnit] = useState<'section' | 'slide'>('section')
  const [dimOpacity, setDimOpacity] = useState(25)
  const [instantSwitch, setInstantSwitch] = useState(false)
  const [alsoAddCueSlides, setAlsoAddCueSlides] = useState(false)

  // Picker modal inside AutoSlidesModal
  const [pickerTarget, setPickerTarget] = useState<'single' | number | null>(null)

  // Destination state
  const activeItemHasContent = Boolean(
    activeItem &&
      activeItem.groups.some((g) =>
        g.slides.some((s) => s.kind === 'image' || (s.kind === 'lyric' && s.lines.some((l) => l.trim())))
      )
  )
  const [destination, setDestination] = useState<DestinationMode>(
    !activeItem ? 'new-item' : activeItemHasContent ? 'append' : 'replace'
  )
  const [newSongTitle, setNewSongTitle] = useState('New Song')
  const [targetCategoryId, setTargetCategoryId] = useState(activePlan?.categories[0]?.id ?? '')

  useEffect(() => {
    if (!open) return
    setRawText(initialText)
    setSectionOverrides({})
    setBgMode(usableMedia.length > 0 ? 'auto-match' : 'none')
    setSingleBgId(usableMedia[0]?.id ?? null)
    setRotateIds(usableMedia.slice(0, 3).map((m) => m.id))
    setDestination(!activeItem ? 'new-item' : activeItemHasContent ? 'append' : 'replace')
    setTargetCategoryId(activePlan?.categories[0]?.id ?? '')
    const firstLine = initialText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('['))
    setNewSongTitle(firstLine ? firstLine.slice(0, 36) : 'New Song')
  }, [open, initialText, activeItem, activePlan])

  const parsed = useMemo(
    () =>
      parseFullLyrics(rawText, {
        splitMode,
        linesPerSlide,
        stripChords,
        uppercase,
        reuseRepeatedMarkers,
        includeBlankEndSlide
      }),
    [rawText, splitMode, linesPerSlide, stripChords, uppercase, reuseRepeatedMarkers, includeBlankEndSlide]
  )

  const autoMatchedMap = useMemo(
    () => autoMatchSectionBackgrounds(parsed.sections, usableMedia, shuffleSeed),
    [parsed.sections, usableMedia, shuffleSeed]
  )

  const resolveMediaIdForSlide = (sectionIndex: number, globalSlideIndex: number): string | null => {
    if (bgMode === 'none' || usableMedia.length === 0) return null
    if (bgMode === 'single') return singleBgId
    if (bgMode === 'auto-match') {
      if (sectionIndex in sectionOverrides) return sectionOverrides[sectionIndex]
      return autoMatchedMap[sectionIndex] ?? null
    }
    if (bgMode === 'rotate') {
      const pool = rotateIds.length > 0 ? rotateIds : usableMedia.map((m) => m.id)
      const idx = rotateUnit === 'section' ? sectionIndex : globalSlideIndex
      return pool[idx % pool.length] ?? null
    }
    return null
  }

  const findMedia = (id: string | null): MediaAsset | undefined =>
    id ? usableMedia.find((m) => m.id === id) : undefined

  const handleConfirm = (): void => {
    if (parsed.stats.totalSlides === 0) return

    let globalSlideCounter = 0
    const builtGroups = parsed.sections.map((sec, secIdx) => {
      const sectionBgId = resolveMediaIdForSlide(secIdx, globalSlideCounter)
      const slides: Slide[] = []

      if (alsoAddCueSlides && sectionBgId) {
        const asset = findMedia(sectionBgId)
        if (asset) {
          slides.push({
            id: `cue-${Date.now()}-${secIdx}`,
            kind: 'media',
            index: 0,
            lines: [],
            mediaId: asset.id,
            label: asset.name,
            cue: 'BG'
          })
        }
      }

      sec.slides.forEach((lines, slIdx) => {
        const assignedMediaId = resolveMediaIdForSlide(secIdx, globalSlideCounter)
        globalSlideCounter += 1
        const background: SlideBackgroundConfig | undefined =
          bgMode === 'none'
            ? undefined
            : assignedMediaId
              ? {
                  action: 'set',
                  mediaId: assignedMediaId,
                  dimOpacity,
                  instantSwitch
                }
              : { action: 'inherit', mediaId: null }

        slides.push({
          id: `auto-${Date.now()}-${secIdx}-${slIdx}`,
          kind: lines.length === 0 ? 'blank' : 'lyric',
          index: 0,
          lines,
          style: { ...DEFAULT_SLIDE_STYLE },
          background
        })
      })

      return {
        id: `grp-${Date.now()}-${secIdx}`,
        label: sec.label,
        color: sec.color,
        slides
      }
    })

    const reindexItem = (item: ServiceItem): ServiceItem => {
      let idx = 1
      return {
        ...item,
        groups: item.groups.map((g) => ({
          ...g,
          slides: g.slides.map((s) => ({ ...s, index: idx++ }))
        }))
      }
    }

    const workingPlans = structuredClone(state.servicePlans)
    let plan = workingPlans.find((p) => p.id === state.activePlanId) ?? workingPlans[0] ?? null
    if (!plan) {
      plan = {
        id: `plan-${Date.now()}`,
        name: 'Service Plan',
        dateLabel: 'Service Plan',
        categories: [{ id: 'cat-worship', name: 'Worship Set', order: 0 }],
        items: []
      }
      workingPlans.push(plan)
    }

    const msg = `Generated ${parsed.stats.totalSlides} slides across ${parsed.stats.sectionCount} sections`

    if (destination === 'new-item' || !activeItem) {
      let catId = targetCategoryId
      if (!catId || !plan.categories.some((c) => c.id === catId)) {
        catId = plan.categories[0]?.id ?? `cat-${Date.now()}`
        if (!plan.categories.some((c) => c.id === catId)) {
          plan.categories.push({ id: catId, name: 'Worship Set', order: plan.categories.length })
        }
      }
      const newItemId = `item-${Date.now()}`
      const newItem: ServiceItem = reindexItem({
        id: newItemId,
        title: newSongTitle.trim() || 'New Song',
        section: catId,
        type: 'song',
        accentColor: parsed.sections[0]?.color ?? '#3B82F6',
        arrangements: ['Default'],
        activeArrangement: 'Default',
        groups: builtGroups
      })
      plan.items.push(newItem)
      onCommit(workingPlans, { newPlanId: plan.id, newItemId, toastMessage: msg })
      onClose()
      return
    }

    const targetItem = plan.items.find((i) => i.id === activeItem.id)
    if (!targetItem) return

    if (destination === 'replace') {
      targetItem.groups = builtGroups
    } else {
      targetItem.groups = [...targetItem.groups, ...builtGroups]
    }
    const updated = reindexItem(targetItem)
    plan.items = plan.items.map((i) => (i.id === updated.id ? updated : i))
    onCommit(workingPlans, { newPlanId: plan.id, newItemId: updated.id, toastMessage: msg })
    onClose()
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && pickerTarget === null) {
        onClose()
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && parsed.stats.totalSlides > 0) {
        e.preventDefault()
        handleConfirm()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, pickerTarget, parsed, bgMode, singleBgId, sectionOverrides, rotateIds, rotateUnit, dimOpacity, instantSwitch, alsoAddCueSlides, destination, newSongTitle, targetCategoryId])

  if (!open) return null

  const renderThumbBg = (asset?: MediaAsset): React.ReactNode => {
    if (!asset) return <div className="h-full w-full bg-zinc-900" />
    if (asset.type === 'gradient') {
      return <div className={`motion-bg-base h-full w-full ${getPresetClassName(asset.preset || asset.src)}`} />
    }
    if (asset.type === 'gif') {
      return <img src={asset.src} alt={asset.name} className="h-full w-full object-cover" draggable={false} />
    }
    return <video src={asset.src} className="h-full w-full object-cover" muted loop playsInline />
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[88vh] w-[1080px] max-w-[96vw] flex-col overflow-hidden rounded-lg border border-studio-border bg-[#141418] shadow-2xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-studio-border bg-[#101014] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-[#4E52B5]/25 text-indigo-300">
              <Wand2 className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-[13px] font-semibold text-white">Auto-Slides from Full Lyrics</h3>
              <p className="text-[10.5px] text-zinc-500">
                100% offline parser · detects sections, strips chords, splits slides &amp; attaches motion backgrounds
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Two-Pane Body */}
        <div className="grid flex-1 min-h-0 grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-studio-border">
          {/* LEFT PANE: Paste & Configure */}
          <div className="studio-scroll flex flex-col gap-3 overflow-y-auto p-4">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-semibold uppercase tracking-wider text-zinc-400">
                  Paste Full Song Lyrics
                </span>
                <span className="text-zinc-500 tabular-nums">
                  {parsed.stats.sectionCount} sections · {parsed.stats.totalSlides} slides
                  {parsed.stats.removedChordLines > 0 && ` · ${parsed.stats.removedChordLines} chord lines stripped`}
                  {parsed.stats.repeatedSectionsExpanded > 0 && ` · ${parsed.stats.repeatedSectionsExpanded} repeated expanded`}
                </span>
              </div>
              <textarea
                autoFocus
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={
                  'Paste full song lyrics here (e.g. [Verse 1], [Chorus], [Bridge]...)\n\n[Verse 1]\nG   D/F#   Em7   C\nAmazing grace how sweet the sound\nThat saved a wretch like me\n\n[Chorus]\n...\n\n[Chorus]'
                }
                className="h-[190px] w-full resize-y rounded border border-studio-border bg-studio-chrome p-2.5 font-mono text-[11.5px] leading-relaxed text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {/* Split Options */}
            <div className="space-y-2 rounded border border-studio-border bg-[#111115] p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mr-1">
                  Split:
                </span>
                <button
                  type="button"
                  onClick={() => setSplitMode('blank-lines')}
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                    splitMode === 'blank-lines' ? 'bg-studio-active text-white' : 'bg-studio-panel text-zinc-400 hover:text-white'
                  }`}
                >
                  Blank lines
                </button>
                {[2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setSplitMode('fixed-lines')
                      setLinesPerSlide(n)
                    }}
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      splitMode === 'fixed-lines' && linesPerSlide === n
                        ? 'bg-studio-active text-white'
                        : 'bg-studio-panel text-zinc-400 hover:text-white'
                    }`}
                  >
                    {n} lines
                  </button>
                ))}
                <div className="flex items-center gap-1 ml-1 text-[10px] text-zinc-400">
                  <span>Max:</span>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={linesPerSlide}
                    onChange={(e) => setLinesPerSlide(Math.max(1, Math.min(8, Number(e.target.value) || 4)))}
                    className="w-10 rounded border border-studio-border bg-studio-chrome px-1 py-0.5 text-center text-[10px] text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-zinc-300">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={stripChords} onChange={(e) => setStripChords(e.target.checked)} className="accent-indigo-500" />
                  Remove chords
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={reuseRepeatedMarkers} onChange={(e) => setReuseRepeatedMarkers(e.target.checked)} className="accent-indigo-500" />
                  Reuse repeated [Chorus]
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={uppercase} onChange={(e) => setUppercase(e.target.checked)} className="accent-indigo-500" />
                  UPPERCASE
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={includeBlankEndSlide} onChange={(e) => setIncludeBlankEndSlide(e.target.checked)} className="accent-indigo-500" />
                  Add blank end slide
                </label>
              </div>
            </div>

            {/* Auto Background Media Panel */}
            <div className="space-y-2.5 rounded border border-studio-border bg-[#111115] p-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-indigo-300">
                  <Sparkles className="h-3 w-3" />
                  Auto Background Media
                </span>
                <div className="flex rounded border border-studio-border bg-studio-chrome p-0.5 text-[9.5px]">
                  {([
                    ['none', 'None'],
                    ['single', 'Single BG'],
                    ['auto-match', 'Auto-Match'],
                    ['rotate', 'Rotate']
                  ] as Array<[AutoBgMode, string]>).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBgMode(mode)}
                      className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                        bgMode === mode ? 'bg-studio-active text-white' : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {usableMedia.length === 0 ? (
                <div className="flex items-center justify-between rounded border border-dashed border-studio-border px-2.5 py-2 text-[10.5px] text-zinc-400">
                  <span>No loops/GIFs/videos available — slides will be created with Inherit BG.</span>
                  <button
                    type="button"
                    onClick={onImportMedia}
                    className="flex items-center gap-1 rounded bg-studio-panel px-2 py-1 text-[10px] font-semibold text-white hover:bg-studio-hover"
                  >
                    <Upload className="h-3 w-3" />
                    Import GIF/Video
                  </button>
                </div>
              ) : (
                <>
                  {bgMode === 'single' && (
                    <div className="flex items-center gap-2.5 rounded border border-studio-border bg-studio-chrome p-2">
                      <div className="aspect-video w-20 shrink-0 overflow-hidden rounded border border-studio-border">
                        {renderThumbBg(findMedia(singleBgId))}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-[11px] font-semibold text-white">
                          {findMedia(singleBgId)?.name ?? 'None selected'}
                        </div>
                        <div className="text-[9.5px] text-zinc-500">Applied to every generated slide</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPickerTarget('single')}
                        className="rounded border border-studio-border bg-studio-panel px-2.5 py-1 text-[10px] font-semibold text-zinc-200 hover:text-white"
                      >
                        Choose Media
                      </button>
                    </div>
                  )}

                  {bgMode === 'auto-match' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-zinc-400">
                        <span>Mood-matched per section (repeated Chorus reuses same loop)</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSectionOverrides({})
                            setShuffleSeed((s) => s + 1)
                          }}
                          className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] font-semibold text-zinc-200 hover:text-white"
                        >
                          <Shuffle className="h-2.5 w-2.5" />
                          Shuffle
                        </button>
                      </div>
                      {parsed.sections.length === 0 ? (
                        <div className="text-[10px] text-zinc-500 italic">Paste lyrics above to see section assignments.</div>
                      ) : (
                        <div className="max-h-[120px] space-y-1 overflow-y-auto pr-1">
                          {parsed.sections.map((sec, idx) => {
                            const assignedId = sectionOverrides[idx] ?? autoMatchedMap[idx] ?? null
                            const asset = findMedia(assignedId)
                            return (
                              <div
                                key={`${sec.label}-${idx}`}
                                className="flex items-center justify-between gap-2 rounded border border-studio-border/80 bg-studio-chrome px-2 py-1"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="h-2.5 w-1 rounded-full shrink-0" style={{ backgroundColor: sec.color }} />
                                  <span className="truncate text-[10px] font-bold" style={{ color: sec.color }}>
                                    {sec.label}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <div className="aspect-video w-10 overflow-hidden rounded border border-studio-border">
                                    {renderThumbBg(asset)}
                                  </div>
                                  <span className="w-24 truncate text-[10px] text-zinc-300">
                                    {asset?.name ?? 'Inherit'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setPickerTarget(idx)}
                                    className="rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[9.5px] text-zinc-300 hover:text-white"
                                  >
                                    Change
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {bgMode === 'rotate' && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-zinc-400">Select loops to cycle:</span>
                        <div className="flex rounded border border-studio-border bg-studio-chrome p-0.5 text-[9.5px]">
                          <button
                            type="button"
                            onClick={() => setRotateUnit('section')}
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              rotateUnit === 'section' ? 'bg-studio-panel text-white' : 'text-zinc-500'
                            }`}
                          >
                            Per Section
                          </button>
                          <button
                            type="button"
                            onClick={() => setRotateUnit('slide')}
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              rotateUnit === 'slide' ? 'bg-studio-panel text-white' : 'text-zinc-500'
                            }`}
                          >
                            Per Slide
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {usableMedia.map((m) => {
                          const active = rotateIds.includes(m.id)
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setRotateIds((prev) =>
                                  prev.includes(m.id) ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                                )
                              }
                              className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${
                                active
                                  ? 'border-indigo-400 bg-indigo-500/20 text-white'
                                  : 'border-studio-border bg-studio-chrome text-zinc-400'
                              }`}
                            >
                              {active && <Check className="h-2.5 w-2.5" />}
                              {m.name}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {bgMode !== 'none' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-studio-border/60 pt-2 text-[10px]">
                      <div className="flex items-center gap-2">
                        <span className="text-zinc-400">Dim:</span>
                        <input
                          type="range"
                          min={0}
                          max={85}
                          value={dimOpacity}
                          onChange={(e) => setDimOpacity(Number(e.target.value))}
                          className="w-24 accent-indigo-500"
                        />
                        <span className="w-7 text-right font-semibold text-zinc-200 tabular-nums">
                          {dimOpacity}%
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setInstantSwitch(false)}
                          className={`rounded px-2 py-0.5 font-semibold ${
                            !instantSwitch ? 'bg-studio-panel text-white' : 'text-zinc-500'
                          }`}
                        >
                          Fade
                        </button>
                        <button
                          type="button"
                          onClick={() => setInstantSwitch(true)}
                          className={`rounded px-2 py-0.5 font-semibold ${
                            instantSwitch ? 'bg-amber-500/25 text-amber-200' : 'text-zinc-500'
                          }`}
                        >
                          Instant
                        </button>
                      </div>
                      <label className="flex items-center gap-1.5 text-zinc-400 cursor-pointer w-full">
                        <input
                          type="checkbox"
                          checked={alsoAddCueSlides}
                          onChange={(e) => setAlsoAddCueSlides(e.target.checked)}
                          className="accent-indigo-500"
                        />
                        Also add standalone Media Cue slide at each section start
                      </label>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* RIGHT PANE: Live Generated Preview */}
          <div className="studio-scroll flex flex-col gap-3 overflow-y-auto bg-[#0E0E12] p-4">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              <span>Live Slide Preview</span>
              <span className="tabular-nums">{parsed.stats.totalSlides} slide(s)</span>
            </div>

            {parsed.sections.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-studio-border py-16 text-center text-zinc-500 space-y-1.5">
                <Film className="h-7 w-7 opacity-40" />
                <p className="text-[12px]">Paste song lyrics on the left to preview slides in real time.</p>
              </div>
            ) : (
              (() => {
                let runningGlobal = 0
                return parsed.sections.map((sec, secIdx) => (
                  <div key={`${sec.label}-${secIdx}`} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-1 rounded-full" style={{ backgroundColor: sec.color }} />
                      <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: sec.color }}>
                        {sec.label}
                      </span>
                      {sec.wasRepeatedRef && (
                        <span className="rounded bg-indigo-500/20 px-1 text-[8.5px] font-semibold text-indigo-300">
                          Reused
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {sec.slides.map((lines, slIdx) => {
                        const mediaId = resolveMediaIdForSlide(secIdx, runningGlobal)
                        runningGlobal += 1
                        const asset = findMedia(mediaId)
                        const previewLiveState: LiveState = {
                          ...state.liveState,
                          clearFlags: {
                            slideCleared: lines.length === 0,
                            mediaCleared: !asset,
                            audioCleared: true
                          },
                          backgroundLayer: asset
                            ? {
                                mediaId: asset.id,
                                type: asset.type,
                                src: asset.src,
                                preset: asset.preset,
                                loop: true,
                                muted: true,
                                label: asset.name,
                                dimOpacity,
                                triggerId: 0
                              }
                            : {
                                mediaId: null,
                                type: 'gradient',
                                src: '',
                                loop: false,
                                muted: true,
                                dimOpacity: 0,
                                triggerId: 0
                              },
                          lyricLayer: {
                            itemId: null,
                            slideId: null,
                            lines,
                            imageData: null,
                            style: { ...DEFAULT_SLIDE_STYLE },
                            triggerId: 0
                          }
                        }

                        return (
                          <div
                            key={`${secIdx}-${slIdx}`}
                            className="relative aspect-video overflow-hidden rounded border border-studio-border bg-black"
                          >
                            <SlideStage mode="main" liveState={previewLiveState} instant={true} />
                            {asset && (
                              <span className="absolute right-1 top-1 z-20 rounded bg-black/70 px-1 py-0.5 text-[7.5px] font-semibold text-zinc-200">
                                {asset.name}
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))
              })()
            )}
          </div>
        </div>

        {/* Footer: Destination & Confirm */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-studio-border bg-[#101014] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-zinc-500 font-semibold">Destination:</span>
            {activeItem && (
              <>
                <button
                  type="button"
                  onClick={() => setDestination('replace')}
                  className={`rounded border px-2 py-1 text-[10.5px] font-semibold ${
                    destination === 'replace'
                      ? 'border-amber-500/70 bg-amber-500/20 text-amber-200'
                      : 'border-studio-border bg-studio-panel text-zinc-400 hover:text-white'
                  }`}
                >
                  Replace current item
                </button>
                <button
                  type="button"
                  onClick={() => setDestination('append')}
                  className={`rounded border px-2 py-1 text-[10.5px] font-semibold ${
                    destination === 'append'
                      ? 'border-indigo-500 bg-indigo-500/20 text-white'
                      : 'border-studio-border bg-studio-panel text-zinc-400 hover:text-white'
                  }`}
                >
                  Append to current item
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setDestination('new-item')}
              className={`rounded border px-2 py-1 text-[10.5px] font-semibold ${
                destination === 'new-item'
                  ? 'border-indigo-500 bg-indigo-500/20 text-white'
                  : 'border-studio-border bg-studio-panel text-zinc-400 hover:text-white'
              }`}
            >
              Create as new Song item
            </button>

            {destination === 'new-item' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newSongTitle}
                  onChange={(e) => setNewSongTitle(e.target.value)}
                  placeholder="Song title"
                  className="w-36 rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white"
                />
                {(activePlan?.categories.length ?? 0) > 0 && (
                  <select
                    value={targetCategoryId}
                    onChange={(e) => setTargetCategoryId(e.target.value)}
                    className="rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[10.5px] text-white"
                  >
                    {activePlan!.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-studio-border bg-studio-panel px-3 py-1.5 text-[11px] text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={parsed.stats.totalSlides === 0}
              onClick={handleConfirm}
              className="flex items-center gap-1.5 rounded bg-[#4E52B5] px-4 py-1.5 text-[11px] font-semibold text-white hover:bg-[#5E62CC] disabled:opacity-40"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Generate {parsed.stats.totalSlides} Slide{parsed.stats.totalSlides === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>

      <MediaPickerModal
        open={pickerTarget !== null}
        mediaLibrary={usableMedia}
        selectedMediaId={
          pickerTarget === 'single'
            ? singleBgId ?? undefined
            : typeof pickerTarget === 'number'
              ? sectionOverrides[pickerTarget] ?? autoMatchedMap[pickerTarget] ?? undefined
              : undefined
        }
        onSelect={(media) => {
          if (pickerTarget === 'single') {
            setSingleBgId(media.id)
          } else if (typeof pickerTarget === 'number') {
            setSectionOverrides((prev) => ({ ...prev, [pickerTarget]: media.id }))
          }
          setPickerTarget(null)
        }}
        onImport={onImportMedia}
        onDeleteMedia={onDeleteMedia}
        onClose={() => setPickerTarget(null)}
      />
    </div>
  )
}
