import React, { useEffect, useRef, useState } from 'react'
import {
  Minus,
  Plus,
  Repeat,
  Upload,
  Check,
  Film,
  Sparkles,
  Trash2,
  EyeOff,
  Eye,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  ArrowUp,
  ArrowDown,
  BookOpen,
  RotateCcw,
  AlertTriangle,
  SlidersHorizontal
} from 'lucide-react'
import type {
  AppState,
  MediaAsset,
  ServiceItem,
  Slide,
  SlideTextStyle,
  TextHorizontalAlign,
  TextVerticalAlign,
  TransitionConfig,
  WorkspaceMode
} from '@shared/types'
import { DEFAULT_SLIDE_STYLE } from '@shared/types'
import { GROUP_COLORS, SECTION_PRESETS, normalizeSlideStyle } from '@shared/defaultData'
import {
  FONT_PRESETS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  FONT_SIZE_PRESETS,
  clampFontSize,
  getFontPreset,
  resolveFontFamily
} from '@shared/fonts'
import { formatTransitionSummary } from '@shared/transitions'
import { getPresetClassName } from '../utils/media'
import { TransitionAdjuster } from './TransitionAdjuster'
import { BibleView } from './BibleView'
import type { QuickBibleTarget } from './QuickBibleModal'

interface SlideCanvasProps {
  state: AppState
  activeItem: ServiceItem | null
  gridCols: number
  onGridColsChange: (cols: number) => void
  onStateChange: (next: AppState) => void
  onTriggerMedia: (media: MediaAsset) => void
  onTriggerLyric: (itemId: string, slideId: string) => void
  onClearSlide: () => void
  onUpdateArrangement: (arrangement: string) => void
  onUpdateSlideLines: (groupId: string, slideId: string, lines: string[]) => void
  onUpdateSlideStyle: (groupId: string, slideId: string, style: SlideTextStyle) => void
  onApplyStyleToGroup: (groupId: string, style: SlideTextStyle) => void
  onApplyStyleToAll: (style: SlideTextStyle) => void
  onUpdateSlideTransition: (groupId: string, slideId: string, transition: TransitionConfig | undefined) => void
  onApplyTransitionToGroup: (groupId: string, transition: TransitionConfig | undefined) => void
  onApplyTransitionToAll: (transition: TransitionConfig | undefined) => void
  onAddBlankSlide: (groupId: string) => void
  onAddMediaSlide: (groupId: string) => void
  onChangeMediaSlide: (groupId: string, slideId: string, currentMediaId?: string) => void
  onRemoveMediaFromSlide: (groupId: string, slideId: string) => void
  onDeleteSlide: (groupId: string, slideId: string) => void
  onAddSection: (label: string, color: string) => void
  onRenameSection: (groupId: string, label: string) => void
  onChangeSectionColor: (groupId: string, color: string) => void
  onReorderSection: (groupId: string, direction: 'up' | 'down') => void
  onDeleteSection: (groupId: string) => void
  onImportMedia: () => void
  onDeleteMedia: (mediaId: string) => void
  onRestorePresets: () => void
  onOpenTransitions: () => void
  onOpenQuickBible: (target: QuickBibleTarget) => void
  onOpenAddItem: () => void
  onModeChange: (mode: WorkspaceMode) => void
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void
}

const GRID_CLASS_MAP: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5'
}

const COLOR_SWATCHES = Object.values(GROUP_COLORS)

const AutoGrowTextarea: React.FC<{
  value: string
  style: React.CSSProperties
  placeholder?: string
  onChange: (val: string) => void
  onBlur: () => void
  onFocus: () => void
}> = ({ value, style, placeholder, onChange, onBlur, onFocus }) => {
  const ref = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.max(88, el.scrollHeight)}px`
  }, [value, style.fontSize, style.fontFamily])

  return (
    <textarea
      ref={ref}
      value={value}
      rows={Math.max(3, value.split('\n').length)}
      style={style}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      placeholder={placeholder}
      className="w-full min-h-[88px] resize-none overflow-hidden rounded border border-studio-border bg-studio-canvas px-2.5 py-2 font-semibold text-white leading-snug focus:border-indigo-500 focus:outline-none"
    />
  )
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  state,
  activeItem,
  gridCols,
  onGridColsChange,
  onStateChange,
  onTriggerMedia,
  onTriggerLyric,
  onClearSlide,
  onUpdateArrangement,
  onUpdateSlideLines,
  onUpdateSlideStyle,
  onApplyStyleToGroup,
  onApplyStyleToAll,
  onUpdateSlideTransition,
  onApplyTransitionToGroup,
  onApplyTransitionToAll,
  onAddBlankSlide,
  onAddMediaSlide,
  onChangeMediaSlide,
  onRemoveMediaFromSlide,
  onDeleteSlide,
  onAddSection,
  onRenameSection,
  onChangeSectionColor,
  onReorderSection,
  onDeleteSection,
  onImportMedia,
  onDeleteMedia,
  onRestorePresets,
  onOpenTransitions,
  onOpenQuickBible,
  onOpenAddItem,
  onModeChange,
  onToast
}) => {
  const [editingText, setEditingText] = useState<Record<string, string>>({})
  const [selectedEditRef, setSelectedEditRef] = useState<{ groupId: string; slideId: string } | null>(null)
  const [showTransitionStrip, setShowTransitionStrip] = useState(false)
  const [addingCustomSection, setAddingCustomSection] = useState(false)
  const [customSectionLabel, setCustomSectionLabel] = useState('')
  const [customSectionColor, setCustomSectionColor] = useState<string>(GROUP_COLORS.intro)
  const [confirmDeleteMedia, setConfirmDeleteMedia] = useState<MediaAsset | null>(null)

  const totalSlides = activeItem
    ? activeItem.groups.reduce((acc, g) => acc + g.slides.length, 0)
    : 0
  const slideCleared = state.liveState.clearFlags.slideCleared
  const liveBgId = state.liveState.clearFlags.mediaCleared
    ? null
    : state.liveState.backgroundLayer.mediaId
  const liveSlideId = slideCleared ? null : state.liveState.lyricLayer.slideId

  const findMedia = (mediaId?: string): MediaAsset | undefined => {
    if (!mediaId) return undefined
    return state.mediaLibrary.find((m) => m.id === mediaId)
  }

  const handleSlideClick = (slide: Slide): void => {
    if (!activeItem) return
    if (slide.kind === 'media') {
      const asset = findMedia(slide.mediaId)
      if (asset) onTriggerMedia(asset)
      return
    }
    if (slide.kind === 'blank') {
      onClearSlide()
      return
    }
    onTriggerLyric(activeItem.id, slide.id)
  }

  // Locate currently selected slide in Edit mode (or fallback to first lyric slide)
  const activeEditTarget = (() => {
    if (!activeItem) return null
    if (selectedEditRef) {
      const group = activeItem.groups.find((g) => g.id === selectedEditRef.groupId)
      const slide = group?.slides.find((s) => s.id === selectedEditRef.slideId)
      if (group && slide) return { group, slide }
    }
    for (const group of activeItem.groups) {
      const slide = group.slides.find((s) => s.kind !== 'media')
      if (slide) return { group, slide }
    }
    return null
  })()

  const activeStyle: SlideTextStyle = normalizeSlideStyle(activeEditTarget?.slide.style)

  const updateActiveStyle = (patch: Partial<SlideTextStyle>): void => {
    if (!activeEditTarget) return
    onUpdateSlideStyle(activeEditTarget.group.id, activeEditTarget.slide.id, {
      ...activeStyle,
      ...patch
    })
  }

  const renderEmptyItemState = (): React.ReactNode => (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <div className="max-w-sm rounded-xl border border-studio-border bg-studio-sidebar p-6 space-y-3">
        <p className="text-[13px] font-semibold text-zinc-200">No item selected</p>
        <p className="text-[11.5px] text-zinc-500">
          Create a service plan and add a song, sermon deck, scripture reading, or media cue to start presenting.
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={onOpenAddItem}
            className="inline-flex items-center gap-1.5 rounded bg-studio-active px-3.5 py-1.5 text-[11.5px] font-semibold text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Item
          </button>
          <button
            type="button"
            onClick={() => onModeChange('bible')}
            className="inline-flex items-center gap-1.5 rounded border border-studio-border bg-studio-panel px-3 py-1.5 text-[11.5px] text-zinc-200 hover:bg-studio-hover"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Bible Lookup
          </button>
        </div>
      </div>
    </div>
  )

  const renderShowGrid = (): React.ReactNode => {
    if (!activeItem) return renderEmptyItemState()
    if (activeItem.groups.length === 0) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center space-y-3">
          <p className="text-[12px] text-zinc-400">This item has no sections or slides yet.</p>
          <button
            type="button"
            onClick={() => onModeChange('edit')}
            className="rounded bg-studio-active px-3.5 py-1.5 text-[11.5px] font-semibold text-white hover:opacity-90"
          >
            Open in Edit Mode
          </button>
        </div>
      )
    }

    return (
      <div className="space-y-4 p-3.5">
        {activeItem.groups.map((group) => (
          <section key={group.id} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-1 rounded-full" style={{ backgroundColor: group.color }} />
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.12em]"
                  style={{ color: group.color }}
                >
                  {group.label}
                </span>
                <span className="text-[10px] text-zinc-500 tabular-nums">
                  {group.slides.length}
                </span>
              </div>
              <div className="h-[1px] flex-1 ml-3 opacity-30" style={{ backgroundColor: group.color }} />
            </div>

            <div className={`grid gap-2.5 ${GRID_CLASS_MAP[gridCols] ?? 'grid-cols-4'}`}>
              {group.slides.map((slide) => {
                const isMedia = slide.kind === 'media'
                const isBlank = slide.kind === 'blank' || (!isMedia && slide.lines.every((l) => !l.trim()))
                const mediaAsset = isMedia ? findMedia(slide.mediaId) : undefined
                const isLiveMedia = isMedia && mediaAsset?.id === liveBgId
                const isLiveLyric = !isMedia && !isBlank && slide.id === liveSlideId
                const slideStyle = normalizeSlideStyle(slide.style)

                const justifyCls =
                  slideStyle.verticalAlign === 'top'
                    ? 'justify-start pt-[8cqw]'
                    : slideStyle.verticalAlign === 'bottom'
                      ? 'justify-end pb-[8cqw]'
                      : 'justify-center'
                const alignCls =
                  slideStyle.textAlign === 'left'
                    ? 'items-start text-left'
                    : slideStyle.textAlign === 'right'
                      ? 'items-end text-right'
                      : 'items-center text-center'

                const ringStyle: React.CSSProperties = isLiveLyric
                  ? {
                      borderColor: group.color,
                      boxShadow: `0 0 0 1px #FFFFFF inset, 0 0 12px ${group.color}88`
                    }
                  : isLiveMedia
                    ? {
                        borderColor: '#22C55E',
                        boxShadow: '0 0 0 1px #FFFFFF inset, 0 0 12px rgba(34,197,94,0.65)'
                      }
                    : {
                        borderColor: isBlank ? '#2A2A2F' : `${group.color}88`
                      }

                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => handleSlideClick(slide)}
                    style={ringStyle}
                    className={`stage-container group relative aspect-video w-full overflow-hidden rounded-[5px] border-2 text-center transition-transform duration-100 hover:brightness-110 active:scale-[0.985] ${
                      isMedia ? 'bg-black' : 'studio-checkerboard'
                    }`}
                  >
                    {isMedia && mediaAsset && (
                      <div className="absolute inset-0">
                        {mediaAsset.type === 'gradient' && (
                          <div className={`motion-bg-base h-full w-full ${getPresetClassName(mediaAsset.preset || mediaAsset.src)}`} />
                        )}
                        {mediaAsset.type === 'gif' && !mediaAsset.missing && (
                          <img src={mediaAsset.src} alt={mediaAsset.name} className="h-full w-full object-cover" draggable={false} />
                        )}
                        {mediaAsset.type === 'video' && !mediaAsset.missing && (
                          <video src={mediaAsset.src} className="h-full w-full object-cover" muted loop playsInline />
                        )}
                        {mediaAsset.missing && (
                          <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-amber-400">
                            <AlertTriangle className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                    )}

                    {isMedia && !mediaAsset && (
                      <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 text-[9px] text-zinc-500">
                        Unassigned Media
                      </div>
                    )}

                    {!isMedia && !isBlank && (
                      <div
                        className={`absolute inset-0 flex flex-col px-[7cqw] ${justifyCls} ${alignCls}`}
                        style={{
                          fontFamily: resolveFontFamily(slideStyle.fontFamily),
                          fontSize: `calc((${slideStyle.fontSize} / 1280) * 100cqw)`
                        }}
                      >
                        {slide.lines.map((line, i) => (
                          <div
                            key={i}
                            className="font-extrabold leading-[1.18] tracking-[0.02em] text-white break-words max-w-full"
                            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
                          >
                            {line}
                          </div>
                        ))}
                      </div>
                    )}

                    {isBlank && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                        <span className="text-[9px] font-medium uppercase tracking-widest text-zinc-600 group-hover:text-zinc-400">
                          Empty
                        </span>
                      </div>
                    )}

                    <div className="absolute bottom-1 left-1 flex items-center gap-1">
                      <span
                        className="flex h-4 min-w-[16px] items-center justify-center rounded-[3px] px-1 text-[9px] font-bold text-white tabular-nums"
                        style={{ backgroundColor: isBlank ? '#27272A' : `${group.color}DD` }}
                      >
                        {slide.index}
                      </span>
                      {isMedia && (
                        <span className="flex h-4 items-center gap-0.5 rounded-[3px] bg-black/70 px-1 text-[8px] font-semibold text-zinc-200">
                          <Repeat className="h-2.5 w-2.5" />
                          BG
                        </span>
                      )}
                    </div>

                    {(isLiveLyric || isLiveMedia) && (
                      <div className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: isLiveMedia ? '#22C55E' : group.color }}
                        />
                        {isLiveMedia ? 'BG' : 'LIVE'}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    )
  }

  const handleAddPresetSection = (label: string, color: string, autoNumber?: boolean): void => {
    if (!activeItem) return
    let finalLabel = label
    if (autoNumber) {
      const count = activeItem.groups.filter((g) => g.label.toUpperCase().startsWith(label.toUpperCase())).length
      finalLabel = `${label} ${count + 1}`
    }
    onAddSection(finalLabel, color)
  }

  const renderEditMode = (): React.ReactNode => {
    if (!activeItem) return renderEmptyItemState()

    const currentFont = getFontPreset(activeStyle.fontFamily)
    const activeTxOverride = activeEditTarget?.slide.transition

    return (
      <div className="flex flex-col min-h-full">
        {/* Sticky Typography Toolbar */}
        <div className="sticky top-0 z-20 border-b border-studio-border bg-[#131317]/95 backdrop-blur-sm px-3.5 py-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Font selector */}
            <div className="flex items-center gap-1.5">
              <select
                value={currentFont.id}
                onChange={(e) => updateActiveStyle({ fontFamily: e.target.value })}
                style={{ fontFamily: currentFont.cssFamily }}
                className="rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
                title="Font family (offline-safe presets)"
              >
                {FONT_PRESETS.map((f) => (
                  <option key={f.id} value={f.id} style={{ fontFamily: f.cssFamily }}>
                    {f.label}
                  </option>
                ))}
              </select>

              {/* Size stepper + input + quick presets */}
              <div className="flex items-center rounded border border-studio-border bg-studio-chrome">
                <button
                  type="button"
                  onClick={() => updateActiveStyle({ fontSize: clampFontSize(activeStyle.fontSize - 2) })}
                  className="px-1.5 py-1 text-zinc-400 hover:text-white"
                  title="Decrease font size"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <input
                  type="number"
                  min={FONT_SIZE_MIN}
                  max={FONT_SIZE_MAX}
                  value={activeStyle.fontSize}
                  onChange={(e) => updateActiveStyle({ fontSize: clampFontSize(Number(e.target.value)) })}
                  className="w-10 bg-transparent text-center text-[11px] font-semibold text-white tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => updateActiveStyle({ fontSize: clampFontSize(activeStyle.fontSize + 2) })}
                  className="px-1.5 py-1 text-zinc-400 hover:text-white"
                  title="Increase font size"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>

              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) updateActiveStyle({ fontSize: Number(e.target.value) })
                }}
                className="rounded border border-studio-border bg-studio-chrome px-1.5 py-1 text-[10px] text-zinc-400"
                title="Size presets"
              >
                <option value="">Size</option>
                {FONT_SIZE_PRESETS.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz}px
                  </option>
                ))}
              </select>

              {/* Horizontal Align */}
              <div className="flex rounded border border-studio-border bg-studio-chrome p-0.5">
                {([
                  ['left', AlignLeft, 'Align Left'],
                  ['center', AlignCenter, 'Align Center (Default)'],
                  ['right', AlignRight, 'Align Right']
                ] as Array<[TextHorizontalAlign, React.FC<{ className?: string }>, string]>).map(
                  ([val, Icon, title]) => (
                    <button
                      key={val}
                      type="button"
                      title={title}
                      onClick={() => updateActiveStyle({ textAlign: val })}
                      className={`rounded p-1 transition-colors ${
                        activeStyle.textAlign === val
                          ? 'bg-studio-active text-white'
                          : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                    </button>
                  )
                )}
              </div>

              {/* Vertical Align */}
              <div className="flex rounded border border-studio-border bg-studio-chrome p-0.5">
                {([
                  ['top', AlignVerticalJustifyStart, 'Align Top'],
                  ['middle', AlignVerticalJustifyCenter, 'Align Middle (Default)'],
                  ['bottom', AlignVerticalJustifyEnd, 'Align Bottom']
                ] as Array<[TextVerticalAlign, React.FC<{ className?: string }>, string]>).map(
                  ([val, Icon, title]) => (
                    <button
                      key={val}
                      type="button"
                      title={title}
                      onClick={() => updateActiveStyle({ verticalAlign: val })}
                      className={`rounded p-1 transition-colors ${
                        activeStyle.verticalAlign === val
                          ? 'bg-studio-active text-white'
                          : 'text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              {activeEditTarget && (
                <>
                  <button
                    type="button"
                    onClick={() => onApplyStyleToGroup(activeEditTarget.group.id, activeStyle)}
                    className="rounded border border-studio-border bg-studio-panel px-2 py-1 text-[10px] text-zinc-300 hover:text-white"
                  >
                    Apply Section
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyStyleToAll(activeStyle)}
                    className="rounded border border-studio-border bg-studio-panel px-2 py-1 text-[10px] text-zinc-300 hover:text-white"
                  >
                    Apply All
                  </button>
                  <button
                    type="button"
                    onClick={() => updateActiveStyle({ ...DEFAULT_SLIDE_STYLE })}
                    title="Reset slide style to default (Center / Middle)"
                    className="rounded border border-studio-border bg-studio-panel p-1 text-zinc-400 hover:text-white"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowTransitionStrip((v) => !v)}
                className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold transition-colors ${
                  showTransitionStrip || activeTxOverride
                    ? 'border-indigo-500/60 bg-indigo-500/20 text-indigo-200'
                    : 'border-studio-border bg-studio-panel text-zinc-300 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                Transition
              </button>
              <button
                type="button"
                onClick={() => onModeChange('show')}
                className="rounded bg-studio-active px-2.5 py-1 text-[10.5px] font-semibold text-white hover:opacity-90"
              >
                Back to Show
              </button>
            </div>
          </div>

          {/* Collapsible Per-Slide Transition Adjuster Strip */}
          {showTransitionStrip && activeEditTarget && (
            <div className="rounded border border-studio-border bg-[#101014] p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[10.5px]">
                  <span className="font-semibold text-zinc-200">
                    Slide #{activeEditTarget.slide.index} Transition:
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSlideTransition(
                        activeEditTarget.group.id,
                        activeEditTarget.slide.id,
                        undefined
                      )
                    }
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      !activeTxOverride
                        ? 'bg-studio-active text-white'
                        : 'bg-studio-panel text-zinc-400 hover:text-white'
                    }`}
                  >
                    Use Global
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSlideTransition(
                        activeEditTarget.group.id,
                        activeEditTarget.slide.id,
                        activeTxOverride ?? { ...state.liveState.transitionConfig.slide }
                      )
                    }
                    className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                      activeTxOverride
                        ? 'bg-studio-active text-white'
                        : 'bg-studio-panel text-zinc-400 hover:text-white'
                    }`}
                  >
                    Custom Override
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onApplyTransitionToGroup(activeEditTarget.group.id, activeTxOverride)
                    }
                    className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[9.5px] text-zinc-300 hover:text-white"
                  >
                    Apply Section
                  </button>
                  <button
                    type="button"
                    onClick={() => onApplyTransitionToAll(activeTxOverride)}
                    className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[9.5px] text-zinc-300 hover:text-white"
                  >
                    Apply All
                  </button>
                </div>
              </div>

              {activeTxOverride && (
                <TransitionAdjuster
                  value={activeTxOverride}
                  previewKind="slide"
                  onChange={(tx) =>
                    onUpdateSlideTransition(
                      activeEditTarget.group.id,
                      activeEditTarget.slide.id,
                      tx
                    )
                  }
                  onReset={() =>
                    onUpdateSlideTransition(
                      activeEditTarget.group.id,
                      activeEditTarget.slide.id,
                      undefined
                    )
                  }
                />
              )}
            </div>
          )}
        </div>

        <div className="space-y-4 p-4">
          {/* Quick-Add Section Preset Bar */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-studio-border bg-studio-sidebar p-2">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-500 px-1">
              + Section:
            </span>
            {SECTION_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleAddPresetSection(preset.label, preset.color, preset.autoNumber)}
                className="flex items-center gap-1 rounded border border-studio-border bg-studio-chrome px-2 py-0.5 text-[10px] font-semibold text-zinc-200 hover:border-zinc-500 hover:text-white"
              >
                <span className="h-2 w-1 rounded-full" style={{ backgroundColor: preset.color }} />
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAddingCustomSection((v) => !v)}
              className="rounded border border-dashed border-studio-border px-2 py-0.5 text-[10px] text-zinc-400 hover:text-white"
            >
              Custom…
            </button>
          </div>

          {addingCustomSection && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!customSectionLabel.trim()) return
                onAddSection(customSectionLabel.trim().toUpperCase(), customSectionColor)
                setCustomSectionLabel('')
                setAddingCustomSection(false)
              }}
              className="flex flex-wrap items-center gap-2 rounded-md border border-studio-border bg-[#131317] p-2.5"
            >
              <input
                type="text"
                autoFocus
                value={customSectionLabel}
                onChange={(e) => setCustomSectionLabel(e.target.value)}
                placeholder="Section label (e.g., Response)"
                className="flex-1 min-w-[160px] rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex items-center gap-1">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setCustomSectionColor(hex)}
                    className={`h-4 w-4 rounded-full border-2 ${
                      customSectionColor === hex ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <button type="submit" className="rounded bg-studio-active px-2.5 py-1 text-[10.5px] font-semibold text-white">
                Add Section
              </button>
              <button
                type="button"
                onClick={() => setAddingCustomSection(false)}
                className="rounded border border-studio-border bg-studio-panel px-2 py-1 text-[10.5px] text-zinc-400"
              >
                Cancel
              </button>
            </form>
          )}

          {activeItem.groups.length === 0 ? (
            <div className="rounded-lg border border-dashed border-studio-border py-12 text-center text-[12px] text-zinc-500">
              Click any section preset above to add your first section and editable slide.
            </div>
          ) : (
            activeItem.groups.map((group, groupIndex) => (
              <section key={group.id} className="space-y-2.5 rounded-md border border-studio-border bg-studio-sidebar p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      title="Cycle section color"
                      onClick={() => {
                        const idx = COLOR_SWATCHES.indexOf(group.color as (typeof COLOR_SWATCHES)[number])
                        onChangeSectionColor(group.id, COLOR_SWATCHES[(idx + 1) % COLOR_SWATCHES.length])
                      }}
                      className="h-3 w-1.5 rounded-full cursor-pointer"
                      style={{ backgroundColor: group.color }}
                    />
                    <input
                      type="text"
                      defaultValue={group.label}
                      onBlur={(e) => {
                        const next = e.target.value.trim().toUpperCase()
                        if (next && next !== group.label) onRenameSection(group.id, next)
                      }}
                      className="bg-transparent text-[11px] font-bold uppercase tracking-wider focus:outline-none focus:underline"
                      style={{ color: group.color }}
                    />
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAddBlankSlide(group.id)}
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-zinc-300 hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      Add Slide
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenQuickBible({
                          targetItemId: activeItem.id,
                          targetSectionId: group.id,
                          label: group.label
                        })
                      }
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-indigo-300 hover:text-white"
                    >
                      <BookOpen className="h-3 w-3" />
                      Add Verse
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddMediaSlide(group.id)}
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-cyan-300 hover:text-white"
                    >
                      <Film className="h-3 w-3" />
                      Add Media
                    </button>
                    <button
                      type="button"
                      disabled={groupIndex === 0}
                      onClick={() => onReorderSection(group.id, 'up')}
                      title="Move section up"
                      className="rounded p-1 text-zinc-500 hover:bg-studio-panel hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={groupIndex === activeItem.groups.length - 1}
                      onClick={() => onReorderSection(group.id, 'down')}
                      title="Move section down"
                      className="rounded p-1 text-zinc-500 hover:bg-studio-panel hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          group.slides.length === 0 ||
                          confirm(`Delete section "${group.label}" and its ${group.slides.length} slide(s)?`)
                        ) {
                          onDeleteSection(group.id)
                        }
                      }}
                      title="Delete section"
                      className="rounded p-1 text-zinc-500 hover:bg-red-500/20 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {group.slides.map((slide) => {
                    const isSelectedCard =
                      activeEditTarget?.group.id === group.id &&
                      activeEditTarget?.slide.id === slide.id

                    if (slide.kind === 'media') {
                      const asset = findMedia(slide.mediaId)
                      return (
                        <div
                          key={slide.id}
                          className="flex gap-2.5 rounded border border-studio-border bg-studio-chrome p-2"
                        >
                          <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded bg-black border border-studio-border">
                            {asset?.type === 'gradient' && (
                              <div className={`motion-bg-base h-full w-full ${getPresetClassName(asset.preset || asset.src)}`} />
                            )}
                            {asset?.type === 'gif' && !asset.missing && (
                              <img src={asset.src} alt={asset.name} className="h-full w-full object-cover" draggable={false} />
                            )}
                            {asset?.type === 'video' && !asset.missing && (
                              <video src={asset.src} className="h-full w-full object-cover" muted loop playsInline />
                            )}
                            {(!asset || asset.missing) && (
                              <div className="flex h-full w-full flex-col items-center justify-center text-amber-400 text-[8px] font-bold">
                                <AlertTriangle className="h-3.5 w-3.5 mb-0.5" />
                                {asset?.missing ? 'Missing File' : 'No Media'}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-1 min-w-0 flex-col justify-between">
                            <div className="flex items-start justify-between gap-1">
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-semibold text-white">
                                  {asset?.name ?? slide.label ?? 'Unassigned Media'}
                                </div>
                                <div className="flex items-center gap-1 mt-0.5">
                                  <span className="rounded bg-zinc-800 px-1 text-[8px] font-bold uppercase text-cyan-300">
                                    {asset ? (asset.type === 'gradient' ? 'LOOP' : asset.type.toUpperCase()) : 'CUE'}
                                  </span>
                                  <span className="text-[9.5px] text-zinc-500">#{slide.index}</span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onDeleteSlide(group.id, slide.id)}
                                title="Delete media cue"
                                className="text-zinc-600 hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1 pt-1">
                              <button
                                type="button"
                                onClick={() => onChangeMediaSlide(group.id, slide.id, slide.mediaId)}
                                className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[9.5px] font-semibold text-zinc-200 hover:bg-studio-hover"
                              >
                                Change Media
                              </button>
                              {slide.mediaId && (
                                <button
                                  type="button"
                                  onClick={() => onRemoveMediaFromSlide(group.id, slide.id)}
                                  className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[9.5px] text-zinc-400 hover:text-red-300"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    }

                    const rawVal = editingText[slide.id] ?? slide.lines.join('\n')
                    const isEmptySlide = !rawVal.trim()
                    const slideStyle = normalizeSlideStyle(slide.style)
                    const fontMeta = getFontPreset(slideStyle.fontFamily)
                    const editorFontPx = Math.min(20, Math.max(12, Math.round(slideStyle.fontSize * 0.28)))

                    return (
                      <div
                        key={slide.id}
                        onClick={() => setSelectedEditRef({ groupId: group.id, slideId: slide.id })}
                        className={`rounded border p-2 flex flex-col gap-1.5 transition-colors ${
                          isSelectedCard
                            ? 'border-indigo-500/80 bg-[#15151B]'
                            : 'border-studio-border bg-studio-chrome'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-[10px] font-semibold text-zinc-400 tabular-nums">
                              #{slide.index}
                            </span>
                            <span className="truncate rounded bg-zinc-800/90 px-1.5 py-0.5 text-[8.5px] text-zinc-400">
                              {fontMeta.label} · {slideStyle.fontSize} · {slideStyle.textAlign}
                              {slide.transition ? ` · ${formatTransitionSummary(slide.transition)}` : ''}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {isEmptySlide && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onOpenQuickBible({
                                    targetItemId: activeItem.id,
                                    targetSlideId: slide.id,
                                    label: `Slide #${slide.index}`
                                  })
                                }}
                                className="flex items-center gap-1 rounded border border-indigo-500/50 bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-300 hover:bg-indigo-500/25"
                              >
                                <BookOpen className="h-2.5 w-2.5" />
                                Insert Verse
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onDeleteSlide(group.id, slide.id)
                              }}
                              className="text-zinc-600 hover:text-red-400 transition-colors"
                              title="Delete slide"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        <AutoGrowTextarea
                          value={rawVal}
                          style={{
                            fontFamily: fontMeta.cssFamily,
                            textAlign: slideStyle.textAlign,
                            fontSize: `${editorFontPx}px`
                          }}
                          onFocus={() => setSelectedEditRef({ groupId: group.id, slideId: slide.id })}
                          onChange={(next) => {
                            setEditingText((prev) => ({ ...prev, [slide.id]: next }))
                          }}
                          onBlur={() => {
                            const lines = (editingText[slide.id] ?? slide.lines.join('\n'))
                              .split('\n')
                              .map((l) => l.trim())
                              .filter(Boolean)
                            onUpdateSlideLines(group.id, slide.id, lines)
                          }}
                          placeholder={'Enter line 1\nEnter line 2'}
                        />
                      </div>
                    )
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    )
  }

  const renderReflowMode = (): React.ReactNode => {
    if (!activeItem) return renderEmptyItemState()
    return (
      <div className="space-y-3 p-4 max-w-4xl">
        <div className="flex items-center justify-between">
          <p className="text-[11px] text-zinc-400">
            Reflow view — click any line block to jump live immediately.
          </p>
          <button
            type="button"
            onClick={() => onModeChange('show')}
            className="rounded border border-studio-border bg-studio-panel px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-studio-hover"
          >
            Back to Show
          </button>
        </div>

        {activeItem.groups.map((group) => (
          <div key={group.id} className="rounded-md border border-studio-border bg-studio-sidebar overflow-hidden">
            <div
              className="flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ backgroundColor: `${group.color}22`, color: group.color }}
            >
              <span>{group.label}</span>
              <span>{group.slides.filter((s) => s.kind === 'lyric').length} lyric slides</span>
            </div>
            <div className="divide-y divide-studio-border/60">
              {group.slides
                .filter((s) => s.kind === 'lyric' && s.lines.some((l) => l.trim()))
                .map((slide) => {
                  const isLive = slide.id === liveSlideId
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => onTriggerLyric(activeItem.id, slide.id)}
                      className={`flex w-full items-center gap-3 px-3 py-2 text-left transition-colors ${
                        isLive ? 'bg-studio-active/30' : 'hover:bg-studio-panel/60'
                      }`}
                    >
                      <span className="w-6 text-[10px] font-bold text-zinc-500 tabular-nums">
                        {slide.index}
                      </span>
                      <div className="flex-1 text-[12px] font-semibold text-zinc-100">
                        {slide.lines.join('  /  ')}
                      </div>
                      {isLive && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                          Live
                        </span>
                      )}
                    </button>
                  )
                })}
            </div>
          </div>
        ))}
      </div>
    )
  }

  const renderMediaMode = (): React.ReactNode => (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-studio-border bg-studio-sidebar p-3">
        <div>
          <h3 className="text-[12px] font-semibold text-white">Local Media &amp; Motion Loops</h3>
          <p className="text-[11px] text-zinc-500">
            Click any loop, GIF, or video to swap only the Background Layer. <span className="text-zinc-400 font-medium">GIF &amp; Video only</span> (static images are rejected).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {state.hiddenPresetIds.length > 0 && (
            <button
              type="button"
              onClick={onRestorePresets}
              className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-studio-hover"
            >
              <RotateCcw className="h-3 w-3" />
              Restore Default Loops
            </button>
          )}
          <button
            type="button"
            onClick={onOpenTransitions}
            className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2.5 py-1.5 text-[11px] text-zinc-200 hover:bg-studio-hover"
          >
            <SlidersHorizontal className="h-3 w-3" />
            Transitions
          </button>
          <button
            type="button"
            onClick={onImportMedia}
            className="flex items-center gap-1.5 rounded bg-studio-active px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 transition-opacity"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Local Media
          </button>
        </div>
      </div>

      {state.mediaLibrary.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-studio-border py-14 text-center space-y-2">
          <Film className="h-8 w-8 text-zinc-600" />
          <p className="text-[12px] font-semibold text-zinc-300">No media in your library</p>
          <p className="text-[11px] text-zinc-500">Import .gif, .mp4, .webm, .mov, or other video files.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {state.mediaLibrary.map((asset) => {
            const isActiveBg = asset.id === liveBgId
            return (
              <div
                key={asset.id}
                onClick={() => onTriggerMedia(asset)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onTriggerMedia(asset)
                }}
                className={`group relative aspect-video w-full cursor-pointer overflow-hidden rounded-[6px] border-2 text-left transition-transform hover:brightness-110 active:scale-[0.99] ${
                  isActiveBg
                    ? 'border-emerald-400 shadow-[0_0_14px_rgba(34,197,94,0.45)]'
                    : 'border-studio-border hover:border-zinc-500'
                }`}
              >
                {asset.type === 'gradient' && (
                  <div className={`motion-bg-base h-full w-full ${getPresetClassName(asset.preset || asset.src)}`} />
                )}
                {asset.type === 'gif' && !asset.missing && (
                  <img src={asset.src} alt={asset.name} className="h-full w-full object-cover" draggable={false} />
                )}
                {asset.type === 'video' && !asset.missing && (
                  <video src={asset.src} className="h-full w-full object-cover" muted loop autoPlay playsInline />
                )}
                {asset.missing && (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-900 text-amber-400 gap-1">
                    <AlertTriangle className="h-5 w-5" />
                    <span className="text-[9px] font-bold uppercase">Missing File</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setConfirmDeleteMedia(asset)
                  }}
                  title="Delete from library (source file on disk is never deleted)"
                  className="absolute left-1.5 top-1.5 rounded bg-black/75 p-1 text-zinc-300 opacity-0 transition-opacity hover:bg-red-600 hover:text-white group-hover:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>

                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 py-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {asset.type === 'gradient' ? (
                      <Sparkles className="h-3 w-3 shrink-0 text-cyan-300" />
                    ) : (
                      <Film className="h-3 w-3 shrink-0 text-amber-300" />
                    )}
                    <span className="truncate text-[11px] font-semibold text-white">{asset.name}</span>
                  </div>
                  <span className="shrink-0 rounded bg-black/65 px-1 py-0.5 text-[8px] font-bold uppercase text-zinc-300">
                    {asset.type === 'gradient' ? 'LOOP' : asset.type.toUpperCase()}
                  </span>
                </div>

                {isActiveBg && (
                  <div className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-black">
                    <Check className="h-2.5 w-2.5" />
                    Live BG
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {confirmDeleteMedia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setConfirmDeleteMedia(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[380px] rounded-lg border border-studio-border bg-[#16161A] p-4 shadow-2xl space-y-3"
          >
            <h3 className="text-[13px] font-semibold text-white">Remove Media from Library?</h3>
            <p className="text-[11.5px] text-zinc-400">
              Remove <strong className="text-white">{confirmDeleteMedia.name}</strong> from Presenter Studio? Your original file on disk will <strong>never</strong> be deleted.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMedia(null)}
                className="rounded border border-studio-border bg-studio-panel px-3 py-1 text-[11px] text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMedia(confirmDeleteMedia.id)
                  setConfirmDeleteMedia(null)
                }}
                className="rounded bg-red-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <main className="flex flex-1 min-w-0 flex-col bg-studio-canvas">
      {/* Center Toolbar (36px) */}
      {state.activeMode !== 'bible' && (
        <div className="flex h-[36px] shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-[#121215] px-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="truncate text-[12px] font-bold uppercase tracking-[0.08em] text-white">
              {state.activeMode === 'media'
                ? 'MEDIA LIBRARY'
                : activeItem?.title ?? 'NO ITEM SELECTED'}
            </h1>

            {activeItem && state.activeMode !== 'media' && (
              <>
                <div className="flex items-center rounded border border-studio-border bg-studio-chrome p-0.5">
                  {activeItem.arrangements.map((arr) => {
                    const active = arr === activeItem.activeArrangement
                    return (
                      <button
                        key={arr}
                        type="button"
                        onClick={() => onUpdateArrangement(arr)}
                        className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                          active ? 'bg-studio-panel text-white' : 'text-zinc-500 hover:text-zinc-200'
                        }`}
                      >
                        {arr}
                      </button>
                    )
                  })}
                </div>
                <span className="rounded border border-studio-border bg-studio-panel/60 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400 tabular-nums">
                  {totalSlides} slides
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {state.activeMode === 'show' && (
              <>
                <button
                  type="button"
                  onClick={onOpenTransitions}
                  className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:text-white"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Transitions
                </button>
                <div className="flex items-center gap-1 rounded border border-studio-border bg-studio-chrome px-1.5 py-0.5">
                  <button
                    type="button"
                    onClick={() => onGridColsChange(Math.max(2, gridCols - 1))}
                    className="text-zinc-400 hover:text-white"
                    title="Larger thumbnails"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-7 text-center text-[10px] font-medium text-zinc-300 tabular-nums">
                    {gridCols}c
                  </span>
                  <button
                    type="button"
                    onClick={() => onGridColsChange(Math.min(5, gridCols + 1))}
                    className="text-zinc-400 hover:text-white"
                    title="Smaller thumbnails"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </>
            )}

            {activeItem && state.activeMode !== 'media' && (
              <button
                type="button"
                onClick={() => {
                  if (slideCleared) {
                    const firstLyric = activeItem.groups
                      .flatMap((g) => g.slides)
                      .find((s) => s.kind === 'lyric' && s.lines.some((l) => l.trim()))
                    if (firstLyric) onTriggerLyric(activeItem.id, firstLyric.id)
                  } else {
                    onClearSlide()
                  }
                }}
                className={`flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                  slideCleared
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                    : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
                }`}
              >
                {slideCleared ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                {slideCleared ? 'Show' : 'Clear'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body */}
      {state.activeMode === 'bible' ? (
        <BibleView state={state} onStateChange={onStateChange} onToast={onToast} />
      ) : (
        <div className="studio-scroll flex-1 overflow-y-auto">
          {state.activeMode === 'show' && renderShowGrid()}
          {state.activeMode === 'edit' && renderEditMode()}
          {state.activeMode === 'reflow' && renderReflowMode()}
          {state.activeMode === 'media' && renderMediaMode()}
        </div>
      )}
    </main>
  )
}
