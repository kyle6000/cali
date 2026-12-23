import React, { useState } from 'react'
import {
  Minus,
  Plus,
  Repeat,
  Upload,
  Check,
  Film,
  Image as ImageIcon,
  Sparkles,
  Trash2,
  EyeOff,
  Eye
} from 'lucide-react'
import type {
  AppState,
  MediaAsset,
  ServiceItem,
  Slide,
  WorkspaceMode
} from '@shared/types'
import { getPresetClassName } from '../utils/media'

interface SlideCanvasProps {
  state: AppState
  activeItem: ServiceItem
  gridCols: number
  onGridColsChange: (cols: number) => void
  onTriggerMedia: (media: MediaAsset) => void
  onTriggerLyric: (itemId: string, slideId: string) => void
  onClearSlide: () => void
  onUpdateArrangement: (arrangement: string) => void
  onUpdateSlideLines: (groupId: string, slideId: string, lines: string[]) => void
  onAddBlankSlide: (groupId: string) => void
  onDeleteSlide: (groupId: string, slideId: string) => void
  onImportMedia: () => void
  onModeChange: (mode: WorkspaceMode) => void
}

const GRID_CLASS_MAP: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5'
}

export const SlideCanvas: React.FC<SlideCanvasProps> = ({
  state,
  activeItem,
  gridCols,
  onGridColsChange,
  onTriggerMedia,
  onTriggerLyric,
  onClearSlide,
  onUpdateArrangement,
  onUpdateSlideLines,
  onAddBlankSlide,
  onDeleteSlide,
  onImportMedia,
  onModeChange
}) => {
  const [editingText, setEditingText] = useState<Record<string, string>>({})
  const totalSlides = activeItem.groups.reduce((acc, g) => acc + g.slides.length, 0)
  const slideCleared = state.liveState.clearFlags.slideCleared
  const liveBgId = state.liveState.clearFlags.mediaCleared ? null : state.liveState.backgroundLayer.mediaId
  const liveSlideId = slideCleared ? null : state.liveState.lyricLayer.slideId

  const findMedia = (mediaId?: string): MediaAsset | undefined => {
    if (!mediaId) return state.mediaLibrary[0]
    return state.mediaLibrary.find((m) => m.id === mediaId) ?? state.mediaLibrary[0]
  }

  const handleSlideClick = (slide: Slide): void => {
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

  const renderShowGrid = (): React.ReactNode => (
    <div className="space-y-4 p-3.5">
      {activeItem.groups.map((group) => (
        <section key={group.id} className="space-y-1.5">
          {/* Colored horizontal group label bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-1 rounded-full"
                style={{ backgroundColor: group.color }}
              />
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
            <div
              className="h-[1px] flex-1 ml-3 opacity-30"
              style={{ backgroundColor: group.color }}
            />
          </div>

          <div className={`grid gap-2.5 ${GRID_CLASS_MAP[gridCols] ?? 'grid-cols-4'}`}>
            {group.slides.map((slide) => {
              const isMedia = slide.kind === 'media'
              const isBlank = slide.kind === 'blank'
              const mediaAsset = isMedia ? findMedia(slide.mediaId) : undefined
              const isLiveMedia = isMedia && mediaAsset?.id === liveBgId
              const isLiveLyric = !isMedia && !isBlank && slide.id === liveSlideId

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
                  {/* Solid Media Tile */}
                  {isMedia && mediaAsset && (
                    <div className="absolute inset-0">
                      {mediaAsset.type === 'gradient' && (
                        <div
                          className={`motion-bg-base h-full w-full ${getPresetClassName(mediaAsset.preset || mediaAsset.src)}`}
                        />
                      )}
                      {mediaAsset.type === 'image' && (
                        <img
                          src={mediaAsset.src}
                          alt={mediaAsset.name}
                          className="h-full w-full object-cover"
                          draggable={false}
                        />
                      )}
                      {mediaAsset.type === 'video' && (
                        <video
                          src={mediaAsset.src}
                          className="h-full w-full object-cover"
                          muted
                          loop
                          playsInline
                        />
                      )}
                      {/* Subtle label overlay on hover */}
                      <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent px-1.5 py-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="truncate text-[9px] font-semibold text-white">
                          {mediaAsset.name}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Lyric Overlay Text */}
                  {slide.kind === 'lyric' && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-[7cqw]">
                      {slide.lines.map((line, i) => (
                        <div
                          key={i}
                          className="text-[6.2cqw] font-extrabold uppercase leading-[1.18] tracking-[0.03em] text-white"
                          style={{ textShadow: '0 1px 6px rgba(0,0,0,0.85)' }}
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Blank slot muted indicator */}
                  {isBlank && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <span className="text-[9px] font-medium uppercase tracking-widest text-zinc-600 group-hover:text-zinc-400">
                        Clear
                      </span>
                    </div>
                  )}

                  {/* Bottom-left index badge + loop icon for media */}
                  <div className="absolute bottom-1 left-1 flex items-center gap-1">
                    <span
                      className="flex h-4 min-w-[16px] items-center justify-center rounded-[3px] px-1 text-[9px] font-bold text-white tabular-nums"
                      style={{
                        backgroundColor: isBlank ? '#27272A' : `${group.color}DD`
                      }}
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

                  {/* Active live dot top-right */}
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

  const renderEditMode = (): React.ReactNode => (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-zinc-400">
          Edit slide lyrics inline. Changes save automatically to local disk (`service-plans.json`).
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
        <section key={group.id} className="space-y-2 rounded-md border border-studio-border bg-studio-sidebar p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-1 rounded-full" style={{ backgroundColor: group.color }} />
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: group.color }}>
                {group.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onAddBlankSlide(group.id)}
              className="flex items-center gap-1 rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-zinc-300 hover:text-white"
            >
              <Plus className="h-3 w-3" />
              Add Slide
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {group.slides.map((slide) => {
              if (slide.kind === 'media') {
                return (
                  <div
                    key={slide.id}
                    className="flex items-center justify-between rounded border border-studio-border bg-studio-chrome px-3 py-2 text-[11px] text-zinc-400"
                  >
                    <span className="flex items-center gap-1.5">
                      <Film className="h-3.5 w-3.5 text-cyan-400" />
                      Media Cue: {slide.label ?? 'Background'}
                    </span>
                    <span className="text-[10px] text-zinc-600">#{slide.index}</span>
                  </div>
                )
              }

              const value = editingText[slide.id] ?? slide.lines.join('\n')
              return (
                <div
                  key={slide.id}
                  className="rounded border border-studio-border bg-studio-chrome p-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold text-zinc-500 tabular-nums">
                      Slide #{slide.index} ({slide.kind})
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteSlide(group.id, slide.id)}
                      className="text-zinc-600 hover:text-red-400 transition-colors"
                      title="Delete slide"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={value}
                    onChange={(e) => {
                      const next = e.target.value
                      setEditingText((prev) => ({ ...prev, [slide.id]: next }))
                    }}
                    onBlur={() => {
                      const lines = (editingText[slide.id] ?? slide.lines.join('\n'))
                        .split('\n')
                        .map((l) => l.trim().toUpperCase())
                        .filter(Boolean)
                      onUpdateSlideLines(group.id, slide.id, lines)
                    }}
                    placeholder="Enter line 1&#10;Enter line 2"
                    className="w-full resize-none rounded border border-studio-border bg-studio-canvas px-2 py-1.5 text-[11px] font-semibold uppercase text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )

  const renderReflowMode = (): React.ReactNode => (
    <div className="space-y-3 p-4 max-w-4xl">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-zinc-400">
          Reflow view — click any line block to jump live or adjust phrasing quickly.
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
              .filter((s) => s.kind === 'lyric')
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

  const renderMediaMode = (): React.ReactNode => (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between rounded-md border border-studio-border bg-studio-sidebar p-3">
        <div>
          <h3 className="text-[12px] font-semibold text-white">Local Media &amp; Motion Loops</h3>
          <p className="text-[11px] text-zinc-500">
            Click any loop or image to swap only the Background Layer without clearing active lyrics.
          </p>
        </div>
        <button
          type="button"
          onClick={onImportMedia}
          className="flex items-center gap-1.5 rounded bg-studio-active px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 transition-opacity"
        >
          <Upload className="h-3.5 w-3.5" />
          Import Local Media
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {state.mediaLibrary.map((asset) => {
          const isActiveBg = asset.id === liveBgId
          return (
            <button
              key={asset.id}
              type="button"
              onClick={() => onTriggerMedia(asset)}
              className={`group relative aspect-video w-full overflow-hidden rounded-[6px] border-2 text-left transition-transform hover:brightness-110 active:scale-[0.99] ${
                isActiveBg
                  ? 'border-emerald-400 shadow-[0_0_14px_rgba(34,197,94,0.45)]'
                  : 'border-studio-border hover:border-zinc-500'
              }`}
            >
              {asset.type === 'gradient' && (
                <div className={`motion-bg-base h-full w-full ${getPresetClassName(asset.preset || asset.src)}`} />
              )}
              {asset.type === 'image' && (
                <img src={asset.src} alt={asset.name} className="h-full w-full object-cover" draggable={false} />
              )}
              {asset.type === 'video' && (
                <video src={asset.src} className="h-full w-full object-cover" muted loop autoPlay playsInline />
              )}

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2 py-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  {asset.type === 'gradient' ? (
                    <Sparkles className="h-3 w-3 shrink-0 text-cyan-300" />
                  ) : asset.type === 'video' ? (
                    <Film className="h-3 w-3 shrink-0 text-amber-300" />
                  ) : (
                    <ImageIcon className="h-3 w-3 shrink-0 text-indigo-300" />
                  )}
                  <span className="truncate text-[11px] font-semibold text-white">{asset.name}</span>
                </div>
                <span className="shrink-0 rounded bg-black/65 px-1 py-0.5 text-[8px] font-bold uppercase text-zinc-300">
                  {asset.durationLabel ?? asset.type}
                </span>
              </div>

              {isActiveBg && (
                <div className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-black">
                  <Check className="h-2.5 w-2.5" />
                  Live BG
                </div>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <main className="flex flex-1 min-w-0 flex-col bg-studio-canvas">
      {/* Center Toolbar (36px) */}
      <div className="flex h-[36px] shrink-0 items-center justify-between gap-2 border-b border-studio-border bg-[#121215] px-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="truncate text-[12px] font-bold uppercase tracking-[0.08em] text-white">
            {activeItem.title}
          </h1>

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
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Thumbnail Zoom Slider (2-5 columns) */}
          {state.activeMode === 'show' && (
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
          )}

          {/* Quick Clear / Show Slide toggle */}
          <button
            type="button"
            onClick={() => {
              if (slideCleared) {
                const firstLyric = activeItem.groups
                  .flatMap((g) => g.slides)
                  .find((s) => s.kind === 'lyric')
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
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="studio-scroll flex-1 overflow-y-auto">
        {state.activeMode === 'show' && renderShowGrid()}
        {state.activeMode === 'edit' && renderEditMode()}
        {state.activeMode === 'reflow' && renderReflowMode()}
        {state.activeMode === 'media' && renderMediaMode()}
      </div>
    </main>
  )
}
