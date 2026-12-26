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
  SlidersHorizontal,
  ImagePlus,
  Presentation,
  Wand2,
  Layers,
  Copy,
  RefreshCw,
  X,
  StickyNote,
  Volume2,
  VolumeX
} from 'lucide-react'
import type {
  AppState,
  MediaAsset,
  ServiceItem,
  Slide,
  SlideBackgroundConfig,
  SlideImageData,
  SlideTextStyle,
  TextHorizontalAlign,
  TextVerticalAlign,
  TransitionConfig,
  WorkspaceMode
} from '@shared/types'
import { DEFAULT_SLIDE_STYLE } from '@shared/types'
import {
  isAllowedPresentationExtension,
  isAllowedSlideImageExtension,
  toSlideAssetUrl
} from '@shared/mediaConstants'
import { looksLikeFullSong } from '@shared/lyricParser'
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
  onAttachSlideBackground: (groupId: string, slideId: string, currentMediaId?: string) => void
  onAttachSectionBackground: (groupId: string) => void
  onUpdateSlideBackground: (groupId: string, slideId: string, bg: SlideBackgroundConfig | undefined) => void
  onApplyBackgroundToSection: (groupId: string, bg: SlideBackgroundConfig | undefined) => void
  onUpdateSlideImageData: (groupId: string, slideId: string, patch: Partial<SlideImageData>) => void
  onReplaceSlideImage: (groupId: string, slideId: string) => void
  onMoveSlide: (groupId: string, slideId: string, direction: 'up' | 'down') => void
  onDuplicateSlide: (groupId: string, slideId: string) => void
  onImportImageSlides: (targetGroupId?: string, filePaths?: string[]) => void
  onOpenPresentationImport: (targetMode?: 'new-item' | 'new-section' | 'append-section', targetSectionId?: string, filePath?: string) => void
  onOpenAutoSlides: (initialText?: string) => void
  onHoverShowSlide: (slide: Slide | null) => void
  onDeleteSlide: (groupId: string, slideId: string) => void
  onAddSection: (label: string, color: string) => void
  onRenameSection: (groupId: string, label: string) => void
  onChangeSectionColor: (groupId: string, color: string) => void
  onReorderSection: (groupId: string, direction: 'up' | 'down') => void
  onDeleteSection: (groupId: string) => void
  onImportMedia: () => void
  onDeleteMedia: (mediaId: string) => void
  onToggleMediaAudioMuted: (mediaId: string, audioMuted: boolean) => void
  onTranscodeMedia: (mediaId: string) => void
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
  onAttachSlideBackground,
  onAttachSectionBackground,
  onUpdateSlideBackground,
  onApplyBackgroundToSection,
  onUpdateSlideImageData,
  onReplaceSlideImage,
  onMoveSlide,
  onDuplicateSlide,
  onImportImageSlides,
  onOpenPresentationImport,
  onOpenAutoSlides,
  onHoverShowSlide,
  onDeleteSlide,
  onAddSection,
  onRenameSection,
  onChangeSectionColor,
  onReorderSection,
  onDeleteSection,
  onImportMedia,
  onDeleteMedia,
  onToggleMediaAudioMuted,
  onTranscodeMedia,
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
  const [isDragOverEdit, setIsDragOverEdit] = useState(false)
  const [pasteHintText, setPasteHintText] = useState<{ slideId: string; text: string } | null>(null)
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({})
  const [expandedImgBg, setExpandedImgBg] = useState<Record<string, boolean>>({})
  const [editingCaptions, setEditingCaptions] = useState<Record<string, string>>({})
  const [imageCardErrors, setImageCardErrors] = useState<Record<string, boolean>>({})
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const scheduleHoverSlide = (slide: Slide | null): void => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    if (!slide) {
      onHoverShowSlide(null)
      return
    }
    hoverTimerRef.current = setTimeout(() => {
      onHoverShowSlide(slide)
    }, 120)
  }

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    }
  }, [])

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
                const isImage = slide.kind === 'image'
                const isBlank =
                  slide.kind === 'blank' ||
                  (!isMedia && !isImage && slide.lines.every((l) => !l.trim()))
                const mediaAsset = isMedia ? findMedia(slide.mediaId) : undefined
                const attachedBg =
                  slide.background?.action === 'set' && slide.background.mediaId
                    ? findMedia(slide.background.mediaId)
                    : undefined
                const isBgCleared = slide.background?.action === 'clear'
                const dimOpacity =
                  typeof slide.background?.dimOpacity === 'number'
                    ? slide.background.dimOpacity / 100
                    : attachedBg
                      ? 0.25
                      : 0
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
                    onMouseEnter={() => scheduleHoverSlide(slide)}
                    onMouseLeave={() => scheduleHoverSlide(null)}
                    style={ringStyle}
                    className={`stage-container group relative aspect-video w-full overflow-hidden rounded-[5px] border-2 text-center transition-transform duration-100 hover:brightness-110 active:scale-[0.985] ${
                      isMedia || isImage || isBgCleared ? 'bg-black' : attachedBg ? 'bg-black' : 'studio-checkerboard'
                    }`}
                  >
                    {(isMedia && mediaAsset) && (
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

                    {!isMedia && attachedBg && (
                      <div className="absolute inset-0">
                        {attachedBg.type === 'gradient' && (
                          <div className={`motion-bg-base h-full w-full ${getPresetClassName(attachedBg.preset || attachedBg.src)}`} />
                        )}
                        {attachedBg.type === 'gif' && !attachedBg.missing && (
                          <img src={attachedBg.src} alt={attachedBg.name} className="h-full w-full object-cover" draggable={false} />
                        )}
                        {attachedBg.type === 'video' && !attachedBg.missing && (
                          <video src={attachedBg.src} className="h-full w-full object-cover" muted loop playsInline />
                        )}
                        {dimOpacity > 0 && (
                          <div
                            className="absolute inset-0"
                            style={{ backgroundColor: `rgba(0,0,0,${dimOpacity})` }}
                          />
                        )}
                      </div>
                    )}

                    {isMedia && !mediaAsset && (
                      <div className="absolute inset-0 flex items-center justify-center bg-zinc-950 text-[9px] text-zinc-500">
                        Unassigned Media
                      </div>
                    )}

                    {isImage && slide.imageData && (
                      <div
                        className="absolute inset-0 flex items-center justify-center"
                        style={{
                          backgroundColor: attachedBg ? 'transparent' : slide.imageData.bgColor || '#000000'
                        }}
                      >
                        <img
                          src={toSlideAssetUrl(slide.imageData.relativePath)}
                          alt={slide.imageData.fileName}
                          decoding="async"
                          draggable={false}
                          className={`h-full w-full ${slide.imageData.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
                        />
                      </div>
                    )}

                    {!isMedia && !isBlank && slide.lines.length > 0 && (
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

                    <div className="absolute bottom-1 left-1 flex items-center gap-1 max-w-[92%]">
                      <span
                        className="flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-[3px] px-1 text-[9px] font-bold text-white tabular-nums"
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
                      {isImage && (
                        <span className="flex h-4 items-center rounded-[3px] bg-black/75 px-1 text-[7.5px] font-bold uppercase text-indigo-200">
                          {slide.imageData?.deckId
                            ? `PPT #${slide.imageData.slideIndex ?? slide.index}`
                            : 'IMG'}
                        </span>
                      )}
                      {!isMedia && attachedBg && (
                        <span className="truncate rounded-[3px] bg-black/75 px-1 text-[7.5px] font-semibold text-cyan-200">
                          BG: {attachedBg.name}
                        </span>
                      )}
                      {!isMedia && isBgCleared && (
                        <span className="rounded-[3px] bg-black/80 px-1 text-[7.5px] font-bold uppercase text-zinc-300">
                          NO BG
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

  const handleEditDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOverEdit(false)
    const files = Array.from(e.dataTransfer.files ?? [])
    if (files.length === 0) return

    const imagePaths: string[] = []
    let pptPath: string | null = null
    const rejected: string[] = []

    for (const file of files) {
      const fullPath = window.presenterAPI.getPathForFile(file)
      const extMatch = file.name.match(/\.[^.]+$/)
      const ext = extMatch ? extMatch[0].toLowerCase() : ''
      if (!fullPath) {
        rejected.push(file.name)
        continue
      }
      if (isAllowedPresentationExtension(ext)) {
        pptPath = fullPath
      } else if (isAllowedSlideImageExtension(ext)) {
        imagePaths.push(fullPath)
      } else {
        rejected.push(file.name)
      }
    }

    if (imagePaths.length > 0) {
      onImportImageSlides(undefined, imagePaths)
    }
    if (pptPath) {
      onOpenPresentationImport(activeItem ? 'new-section' : 'new-item', undefined, pptPath)
    }
    if (rejected.length > 0) {
      onToast(`Unsupported file(s): ${rejected.slice(0, 3).join(', ')}`, 'error')
    }
  }

  const renderSlideBackgroundRow = (groupId: string, slide: Slide): React.ReactNode => {
    const bg = slide.background
    const action = bg?.action ?? 'inherit'
    const attached = action === 'set' && bg?.mediaId ? findMedia(bg.mediaId) : undefined
    const dim = typeof bg?.dimOpacity === 'number' ? bg.dimOpacity : 25
    const instantSwitch = Boolean(bg?.instantSwitch)

    if (action === 'set' && bg?.mediaId) {
      return (
        <div className="flex flex-wrap items-center gap-1.5 rounded border border-studio-border/80 bg-[#101014] px-1.5 py-1 text-[9.5px]">
          <div className="relative aspect-video w-10 shrink-0 overflow-hidden rounded border border-studio-border bg-black">
            {attached?.type === 'gradient' && (
              <div className={`motion-bg-base h-full w-full ${getPresetClassName(attached.preset || attached.src)}`} />
            )}
            {attached?.type === 'gif' && !attached.missing && (
              <img src={attached.src} alt={attached.name} className="h-full w-full object-cover" draggable={false} />
            )}
            {attached?.type === 'video' && !attached.missing && (
              <video src={attached.src} className="h-full w-full object-cover" muted loop playsInline />
            )}
            {(!attached || attached.missing) && (
              <div className="flex h-full w-full items-center justify-center text-amber-400">
                <AlertTriangle className="h-2.5 w-2.5" />
              </div>
            )}
          </div>
          <span className="max-w-[82px] truncate font-semibold text-cyan-200" title={attached?.name ?? 'Missing file'}>
            {attached && !attached.missing ? attached.name : 'Missing file'}
          </span>
          <div className="flex items-center gap-1 ml-auto">
            <span className="text-[8.5px] text-zinc-500">Dim</span>
            <input
              type="range"
              min={0}
              max={85}
              value={dim}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) =>
                onUpdateSlideBackground(groupId, slide.id, {
                  ...bg,
                  action: 'set',
                  dimOpacity: Number(e.target.value)
                })
              }
              className="w-12 accent-indigo-500"
            />
            <span className="w-6 text-[8.5px] text-zinc-400 tabular-nums">{dim}%</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onUpdateSlideBackground(groupId, slide.id, {
                  ...bg,
                  action: 'set',
                  instantSwitch: !instantSwitch
                })
              }}
              title="Toggle Instant (0ms cut) vs Fade transition"
              className={`rounded px-1 py-0.5 text-[8px] font-bold uppercase ${
                instantSwitch ? 'bg-amber-500/25 text-amber-200' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {instantSwitch ? 'Cut' : 'Fade'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onAttachSlideBackground(groupId, slide.id, bg.mediaId ?? undefined)
              }}
              className="rounded border border-studio-border bg-studio-panel px-1 py-0.5 text-[8.5px] text-zinc-300 hover:text-white"
            >
              Change
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onApplyBackgroundToSection(groupId, bg)
              }}
              title="Apply this background to all lyric slides in this section"
              className="rounded border border-studio-border bg-studio-panel px-1 py-0.5 text-[8.5px] text-indigo-300 hover:text-white"
            >
              Section
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onUpdateSlideBackground(groupId, slide.id, { action: 'inherit', mediaId: null })
              }}
              title="Remove attached background (revert to Inherit)"
              className="text-zinc-500 hover:text-red-400"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        </div>
      )
    }

    if (action === 'clear') {
      return (
        <div className="flex items-center justify-between gap-1.5 rounded border border-zinc-800 bg-black/70 px-2 py-1 text-[9.5px]">
          <span className="font-semibold text-zinc-400">BG: Clears to Black</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onUpdateSlideBackground(groupId, slide.id, {
                  action: 'clear',
                  mediaId: null,
                  instantSwitch: !instantSwitch
                })
              }}
              className={`rounded px-1 py-0.5 text-[8px] font-bold uppercase ${
                instantSwitch ? 'bg-amber-500/25 text-amber-200' : 'bg-zinc-800 text-zinc-300'
              }`}
            >
              {instantSwitch ? 'Cut' : 'Fade'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onUpdateSlideBackground(groupId, slide.id, { action: 'inherit', mediaId: null })
              }}
              className="rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[8.5px] text-zinc-300 hover:text-white"
            >
              Revert to Inherit
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="flex items-center justify-between gap-1.5 rounded border border-studio-border/60 bg-[#101014]/60 px-2 py-1 text-[9.5px]">
        <span className="text-zinc-500">BG: Inherit</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onAttachSlideBackground(groupId, slide.id)
            }}
            className="flex items-center gap-0.5 rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[8.5px] font-semibold text-cyan-300 hover:text-white"
          >
            <Film className="h-2.5 w-2.5" />
            Attach Media
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onUpdateSlideBackground(groupId, slide.id, { action: 'clear', mediaId: null })
            }}
            title="Clear active background when this slide goes live"
            className="rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[8.5px] text-zinc-400 hover:text-white"
          >
            Clear BG
          </button>
        </div>
      </div>
    )
  }

  const renderEditMode = (): React.ReactNode => {
    if (!activeItem) return renderEmptyItemState()

    const currentFont = getFontPreset(activeStyle.fontFamily)
    const activeTxOverride = activeEditTarget?.slide.transition

    return (
      <div
        className="relative flex flex-col min-h-full"
        onDragOver={(e) => {
          e.preventDefault()
          if (!isDragOverEdit) setIsDragOverEdit(true)
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return
          setIsDragOverEdit(false)
        }}
        onDrop={handleEditDrop}
      >
        {isDragOverEdit && (
          <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
            <div className="rounded-xl border-2 border-dashed border-indigo-400 bg-[#14141D]/95 px-8 py-6 text-center shadow-2xl">
              <ImagePlus className="mx-auto mb-2 h-8 w-8 text-indigo-300" />
              <p className="text-[13px] font-semibold text-white">
                Drop images or PowerPoint (.pptx / .ppt) to add slides
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Files are copied safely offline into app storage
              </p>
            </div>
          </div>
        )}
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
          {/* Quick-Add Content & Section Preset Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-studio-border bg-studio-sidebar p-2">
            <div className="flex flex-wrap items-center gap-1.5">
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

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAutoSlides('')}
                className="flex items-center gap-1 rounded border border-[#4E52B5]/80 bg-[#4E52B5]/25 px-2.5 py-1 text-[10px] font-semibold text-indigo-100 hover:bg-[#4E52B5]/40"
              >
                <Wand2 className="h-3 w-3 text-indigo-300" />
                Auto-Slides
              </button>
              <button
                type="button"
                onClick={() => onImportImageSlides()}
                className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-1 text-[10px] font-semibold text-zinc-200 hover:text-white"
              >
                <ImagePlus className="h-3 w-3 text-emerald-300" />
                + Add Image Slide
              </button>
              <button
                type="button"
                onClick={() => onOpenPresentationImport('new-section')}
                className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-1 text-[10px] font-semibold text-zinc-200 hover:text-white"
              >
                <Presentation className="h-3 w-3 text-amber-300" />
                + Import PowerPoint
              </button>
            </div>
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
                      onClick={() => onImportImageSlides(group.id)}
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-emerald-300 hover:text-white"
                    >
                      <ImagePlus className="h-3 w-3" />
                      + Image
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenPresentationImport('append-section', group.id)}
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-amber-300 hover:text-white"
                    >
                      <Presentation className="h-3 w-3" />
                      + PPT
                    </button>
                    <button
                      type="button"
                      onClick={() => onAttachSectionBackground(group.id)}
                      title="Assign a background loop/GIF/video across all lyric slides in this section"
                      className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-indigo-200 hover:text-white"
                    >
                      <Layers className="h-3 w-3" />
                      Section BG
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

                    if (slide.kind === 'image' && slide.imageData) {
                      const img = slide.imageData
                      const imgUrl = toSlideAssetUrl(img.relativePath)
                      const capVal = editingCaptions[slide.id] ?? slide.lines.join('\n')
                      const notesOpen = Boolean(expandedNotes[slide.id])
                      const bgOpen = Boolean(expandedImgBg[slide.id] || slide.background?.action === 'set')
                      const hasImgError = Boolean(imageCardErrors[slide.id])

                      return (
                        <div
                          key={slide.id}
                          onClick={() => setSelectedEditRef({ groupId: group.id, slideId: slide.id })}
                          className={`rounded border p-2 flex flex-col gap-2 transition-colors ${
                            isSelectedCard
                              ? 'border-indigo-500/80 bg-[#15151B]'
                              : 'border-studio-border bg-studio-chrome'
                          }`}
                        >
                          <div className="flex gap-2.5">
                            <div
                              className="relative aspect-video w-32 shrink-0 overflow-hidden rounded border border-studio-border"
                              style={{ backgroundColor: img.bgColor || '#000000' }}
                            >
                              {hasImgError ? (
                                <div className="flex h-full w-full flex-col items-center justify-center px-1 text-center text-amber-300">
                                  <AlertTriangle className="h-4 w-4 mb-0.5" />
                                  <span className="text-[7.5px] font-semibold">Format unsupported</span>
                                </div>
                              ) : (
                                <img
                                  src={imgUrl}
                                  alt={img.fileName}
                                  decoding="async"
                                  draggable={false}
                                  onError={() =>
                                    setImageCardErrors((prev) => ({ ...prev, [slide.id]: true }))
                                  }
                                  className={`h-full w-full ${img.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
                                />
                              )}
                              <span className="absolute left-1 bottom-1 rounded bg-black/75 px-1 text-[8px] font-bold text-indigo-200">
                                {img.deckId ? `PPT #${img.slideIndex ?? slide.index}` : 'IMG'}
                              </span>
                            </div>

                            <div className="flex flex-1 min-w-0 flex-col justify-between gap-1">
                              <div className="flex items-start justify-between gap-1">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-bold text-zinc-400 tabular-nums">
                                      #{slide.index}
                                    </span>
                                    <span className="truncate text-[10.5px] font-semibold text-white">
                                      {img.deckName || img.fileName}
                                    </span>
                                  </div>
                                  {slide.transition && (
                                    <span className="mt-0.5 inline-block rounded bg-indigo-500/20 px-1 text-[8px] text-indigo-300">
                                      {formatTransitionSummary(slide.transition)}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onMoveSlide(group.id, slide.id, 'up')
                                    }}
                                    title="Move slide up"
                                    className="rounded p-0.5 text-zinc-500 hover:bg-studio-panel hover:text-white"
                                  >
                                    <ArrowUp className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onMoveSlide(group.id, slide.id, 'down')
                                    }}
                                    title="Move slide down"
                                    className="rounded p-0.5 text-zinc-500 hover:bg-studio-panel hover:text-white"
                                  >
                                    <ArrowDown className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onDuplicateSlide(group.id, slide.id)
                                    }}
                                    title="Duplicate slide"
                                    className="rounded p-0.5 text-zinc-500 hover:bg-studio-panel hover:text-white"
                                  >
                                    <Copy className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onDeleteSlide(group.id, slide.id)
                                    }}
                                    title="Delete slide"
                                    className="rounded p-0.5 text-zinc-500 hover:bg-red-500/20 hover:text-red-400"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1">
                                <div className="flex rounded border border-studio-border bg-studio-panel p-0.5 text-[9px]">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onUpdateSlideImageData(group.id, slide.id, { fit: 'contain' })
                                    }}
                                    className={`rounded px-1.5 py-0.5 font-semibold ${
                                      img.fit === 'contain' ? 'bg-studio-active text-white' : 'text-zinc-400'
                                    }`}
                                  >
                                    Contain
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onUpdateSlideImageData(group.id, slide.id, { fit: 'cover' })
                                    }}
                                    className={`rounded px-1.5 py-0.5 font-semibold ${
                                      img.fit === 'cover' ? 'bg-studio-active text-white' : 'text-zinc-400'
                                    }`}
                                  >
                                    Cover
                                  </button>
                                </div>
                                {img.fit === 'contain' && (
                                  <div className="flex items-center gap-1 px-0.5">
                                    {['#000000', '#111113', '#FFFFFF'].map((hex) => (
                                      <button
                                        key={hex}
                                        type="button"
                                        title={`Backdrop ${hex}`}
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          onUpdateSlideImageData(group.id, slide.id, { bgColor: hex })
                                        }}
                                        className={`h-3 w-3 rounded-full border ${
                                          (img.bgColor || '#000000').toUpperCase() === hex.toUpperCase()
                                            ? 'border-indigo-400 scale-110'
                                            : 'border-zinc-600'
                                        }`}
                                        style={{ backgroundColor: hex }}
                                      />
                                    ))}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onReplaceSlideImage(group.id, slide.id)
                                  }}
                                  className="flex items-center gap-0.5 rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[9px] font-semibold text-zinc-200 hover:text-white"
                                >
                                  <RefreshCw className="h-2.5 w-2.5" />
                                  Replace
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setExpandedNotes((prev) => ({ ...prev, [slide.id]: !notesOpen }))
                                  }}
                                  className={`flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[9px] font-semibold ${
                                    notesOpen || img.speakerNotes
                                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                                      : 'border-studio-border bg-studio-panel text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  <StickyNote className="h-2.5 w-2.5" />
                                  Notes
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setExpandedImgBg((prev) => ({ ...prev, [slide.id]: !bgOpen }))
                                  }}
                                  className="rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[9px] text-zinc-400 hover:text-white"
                                >
                                  BG
                                </button>
                              </div>
                            </div>
                          </div>

                          <input
                            type="text"
                            value={capVal}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              setEditingCaptions((prev) => ({ ...prev, [slide.id]: e.target.value }))
                            }
                            onBlur={() => {
                              const lines = (editingCaptions[slide.id] ?? slide.lines.join('\n'))
                                .split('\n')
                                .map((l) => l.trim())
                                .filter(Boolean)
                              onUpdateSlideLines(group.id, slide.id, lines)
                            }}
                            placeholder="Optional overlay caption text…"
                            className="w-full rounded border border-studio-border bg-studio-canvas px-2 py-1 text-[10.5px] text-zinc-100 placeholder-zinc-600 focus:border-indigo-500 focus:outline-none"
                          />

                          {notesOpen && (
                            <textarea
                              defaultValue={img.speakerNotes ?? ''}
                              rows={2}
                              onClick={(e) => e.stopPropagation()}
                              onBlur={(e) =>
                                onUpdateSlideImageData(group.id, slide.id, {
                                  speakerNotes: e.target.value.trim() || undefined
                                })
                              }
                              placeholder="Speaker notes (displayed on Stage Display)…"
                              className="w-full resize-y rounded border border-amber-500/35 bg-[#12110E] px-2 py-1 text-[10.5px] text-amber-100 placeholder-zinc-600 focus:border-amber-400 focus:outline-none"
                            />
                          )}

                          {bgOpen && renderSlideBackgroundRow(group.id, slide)}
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
                                onMoveSlide(group.id, slide.id, 'up')
                              }}
                              className="text-zinc-600 hover:text-white transition-colors"
                              title="Move slide up"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onMoveSlide(group.id, slide.id, 'down')
                              }}
                              className="text-zinc-600 hover:text-white transition-colors"
                              title="Move slide down"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                onDuplicateSlide(group.id, slide.id)
                              }}
                              className="text-zinc-600 hover:text-white transition-colors"
                              title="Duplicate slide"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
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
                        {pasteHintText?.slideId === slide.id && (
                          <div className="flex items-center justify-between gap-2 rounded border border-indigo-500/50 bg-indigo-500/15 px-2 py-1 text-[9.5px] text-indigo-200">
                            <span>Full song detected — Split with Auto-Slides?</span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onOpenAutoSlides(pasteHintText.text)
                                  setPasteHintText(null)
                                }}
                                className="rounded bg-[#4E52B5] px-1.5 py-0.5 text-[9px] font-semibold text-white hover:bg-[#5E62CC]"
                              >
                                Open Auto-Slides
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setPasteHintText(null)
                                }}
                                className="text-zinc-400 hover:text-white"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}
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
                            if (isEmptySlide && looksLikeFullSong(next)) {
                              setPasteHintText({ slideId: slide.id, text: next })
                            }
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
                        {renderSlideBackgroundRow(group.id, slide)}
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
                  <div className="flex items-center gap-1 shrink-0">
                    {asset.type === 'video' && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onToggleMediaAudioMuted(asset.id, !asset.audioMuted)
                          }}
                          title={asset.audioMuted ? 'Click to enable sound on this video' : 'Click to mute this video loop'}
                          className={`flex items-center gap-0.5 rounded px-1 py-0.5 text-[7.5px] font-bold uppercase ${
                            asset.audioMuted
                              ? 'bg-zinc-800/90 text-zinc-400 hover:text-white'
                              : 'bg-emerald-500/25 text-emerald-300 hover:bg-emerald-500/40'
                          }`}
                        >
                          {asset.audioMuted ? <VolumeX className="h-2.5 w-2.5" /> : <Volume2 className="h-2.5 w-2.5" />}
                          {asset.audioMuted ? 'Muted' : 'Sound'}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onTranscodeMedia(asset.id)
                          }}
                          title={
                            asset.transcodedPath
                              ? 'Already converted to WebM (VP9 + Opus) — click to re-convert'
                              : 'Convert / Fix Codec to Electron-playable .webm with sound'
                          }
                          className={`flex items-center gap-0.5 rounded px-1 py-0.5 text-[7.5px] font-bold uppercase ${
                            asset.transcodedPath
                              ? 'bg-indigo-500/25 text-indigo-200 hover:bg-indigo-500/40'
                              : 'bg-amber-500/25 text-amber-200 hover:bg-amber-500/40'
                          }`}
                        >
                          <RefreshCw className="h-2.5 w-2.5" />
                          {asset.transcodedPath ? 'WebM' : 'Fix Codec'}
                        </button>
                      </>
                    )}
                    <span className="shrink-0 rounded bg-black/65 px-1 py-0.5 text-[8px] font-bold uppercase text-zinc-300">
                      {asset.type === 'gradient' ? 'LOOP' : asset.type.toUpperCase()}
                    </span>
                  </div>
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
