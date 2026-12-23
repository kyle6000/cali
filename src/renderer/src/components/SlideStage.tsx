import React, { useEffect, useState } from 'react'
import type { IdentifyPayload, LiveState, OutputKey } from '@shared/types'
import { getPresetClassName } from '../utils/media'
import { useClock } from '../hooks/useClock'

interface SlideStageProps {
  mode: OutputKey
  liveState: LiveState
  className?: string
  identify?: IdentifyPayload | null
  showPreviewTransparentGrid?: boolean
}

function toSentenceCase(text: string): string {
  if (!text) return ''
  const lower = text.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

export const SlideStage: React.FC<SlideStageProps> = ({
  mode,
  liveState,
  className = '',
  identify = null,
  showPreviewTransparentGrid = false
}) => {
  const clock = useClock(true)

  // Brief cross-dissolve opacity bump when background or lyric revision changes
  const bgKey = `${liveState.backgroundLayer.mediaId ?? 'none'}:${liveState.clearFlags.mediaCleared}`
  const lyricKey = `${liveState.lyricLayer.slideId ?? 'none'}:${liveState.lyricLayer.lines.join('|')}:${liveState.clearFlags.slideCleared}`

  const [bgVisible, setBgVisible] = useState(true)
  const [lyricVisible, setLyricVisible] = useState(true)

  useEffect(() => {
    setBgVisible(false)
    const raf = requestAnimationFrame(() => setBgVisible(true))
    return () => cancelAnimationFrame(raf)
  }, [bgKey])

  useEffect(() => {
    setLyricVisible(false)
    const raf = requestAnimationFrame(() => setLyricVisible(true))
    return () => cancelAnimationFrame(raf)
  }, [lyricKey])

  const renderIdentifyBanner = (): React.ReactNode => {
    if (!identify || !identify.active) return null
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm">
        <div
          className="flex flex-col items-center rounded-xl border-2 border-indigo-400/80 bg-[#111113]/95 px-[4cqw] py-[2.5cqw] text-center shadow-2xl"
        >
          <span className="text-[2.2cqw] font-semibold uppercase tracking-[0.22em] text-indigo-300">
            {mode === 'main'
              ? 'AUDIENCE / MAIN'
              : mode === 'stream'
                ? 'STREAM / ALT OUTPUT'
                : 'STAGE DISPLAY'}
          </span>
          <span className="mt-[0.8cqw] text-[5cqw] font-bold leading-none text-white tabular-nums">
            {identify.label}
          </span>
          <span className="mt-[1cqw] text-[2.4cqw] font-medium text-zinc-300 tabular-nums">
            {identify.displayId !== null ? `Display ID ${identify.displayId} · ` : ''}
            {identify.resolution}
          </span>
        </div>
      </div>
    )
  }

  // ---- STAGE / CONFIDENCE MONITOR ----
  if (mode === 'stage') {
    const hasLyrics = !liveState.clearFlags.slideCleared && liveState.lyricLayer.lines.length > 0
    const line1 = hasLyrics ? liveState.lyricLayer.lines[0] ?? '' : ''
    const line2 = hasLyrics ? liveState.lyricLayer.lines.slice(1).join(' ') : ''
    const nextText =
      liveState.nextSlideLines.length > 0
        ? liveState.nextSlideLines.map((l) => toSentenceCase(l)).join(' / ')
        : ''

    return (
      <div
        className={`stage-container relative w-full h-full overflow-hidden bg-black text-white ${className}`}
      >
        {/* Top bar: CURRENT SLIDE + live clock */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-[3.8cqw] pt-[2.8cqw]">
          <span className="text-[2.6cqw] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            CURRENT SLIDE
          </span>
          <span className="text-[2.8cqw] font-semibold text-zinc-300 tabular-nums">
            {clock}
          </span>
        </div>

        {/* Center confidence lines */}
        <div
          className="absolute inset-0 flex flex-col justify-center px-[4.2cqw] transition-opacity duration-200"
          style={{ opacity: lyricVisible ? 1 : 0.25 }}
        >
          {hasLyrics ? (
            <div className="flex flex-col gap-[1.8cqw]">
              <p className="text-[5.2cqw] font-bold leading-[1.15] tracking-tight text-studio-stageRed">
                {toSentenceCase(line1)}
              </p>
              {line2 && (
                <p className="text-[4.6cqw] font-semibold leading-[1.18] tracking-tight text-studio-stageGreen">
                  {toSentenceCase(line2)}
                </p>
              )}
            </div>
          ) : (
            <p className="text-[3.4cqw] font-medium uppercase tracking-[0.16em] text-zinc-600">
              — SLIDE CLEARED —
            </p>
          )}
        </div>

        {/* Bottom NEXT cue */}
        <div className="absolute inset-x-0 bottom-0 px-[4.2cqw] pb-[3.2cqw]">
          {liveState.stageMessage ? (
            <div className="mb-[1.4cqw] rounded-[0.8cqw] border border-amber-400/60 bg-amber-500/20 px-[2.4cqw] py-[1.2cqw] text-[2.9cqw] font-semibold text-amber-200">
              MSG: {liveState.stageMessage}
            </div>
          ) : null}
          <div className="flex items-baseline gap-[1.4cqw] border-t border-zinc-800/80 pt-[1.5cqw]">
            <span className="shrink-0 text-[2.5cqw] font-bold uppercase tracking-[0.12em] text-zinc-500">
              NEXT:
            </span>
            <span className="truncate text-[2.8cqw] font-medium text-zinc-400">
              {nextText || 'End of song'}
            </span>
          </div>
        </div>

        {renderIdentifyBanner()}
      </div>
    )
  }

  // ---- AUDIENCE / MAIN & STREAM / ALT OUTPUT ----
  const isStream = mode === 'stream'
  const isLowerThird = isStream && liveState.streamStyle === 'lower-third'
  const streamBg = isStream ? liveState.streamBgMode : 'solid'
  const showMedia =
    !liveState.clearFlags.mediaCleared &&
    liveState.backgroundLayer.mediaId !== null &&
    liveState.backgroundLayer.src !== '' &&
    (!isStream || streamBg === 'solid')

  const showLyrics = !liveState.clearFlags.slideCleared && liveState.lyricLayer.lines.length > 0

  let baseBgClass = 'bg-black'
  if (isStream && streamBg === 'chroma') {
    baseBgClass = 'bg-[#00FF00]'
  } else if (isStream && streamBg === 'transparent') {
    baseBgClass = showPreviewTransparentGrid ? 'studio-checkerboard' : 'bg-transparent'
  }

  return (
    <div
      className={`stage-container relative w-full h-full overflow-hidden ${baseBgClass} ${className}`}
    >
      {/* Layer 1: Background Media */}
      {showMedia && (
        <div
          className="absolute inset-0 transition-opacity duration-200"
          style={{ opacity: bgVisible ? 1 : 0.35 }}
        >
          {liveState.backgroundLayer.type === 'gradient' && (
            <div
              className={`motion-bg-base w-full h-full ${getPresetClassName(liveState.backgroundLayer.preset || liveState.backgroundLayer.src)}`}
            />
          )}
          {liveState.backgroundLayer.type === 'image' && (
            <img
              src={liveState.backgroundLayer.src}
              alt={liveState.backgroundLayer.label ?? 'Background'}
              className="w-full h-full object-cover"
              draggable={false}
            />
          )}
          {liveState.backgroundLayer.type === 'video' && (
            <video
              key={liveState.backgroundLayer.src}
              src={liveState.backgroundLayer.src}
              className="w-full h-full object-cover"
              autoPlay
              loop={liveState.backgroundLayer.loop}
              muted={liveState.backgroundLayer.muted || liveState.clearFlags.audioCleared}
              playsInline
            />
          )}
        </div>
      )}

      {/* Layer 2: Foreground Lyric Overlay */}
      {showLyrics && (
        <div
          className={`absolute inset-0 z-10 flex transition-opacity duration-200 ${
            isLowerThird
              ? 'items-end justify-center pb-[6cqw] px-[6cqw]'
              : 'items-center justify-center px-[7cqw]'
          }`}
          style={{ opacity: lyricVisible ? 1 : 0 }}
        >
          {isLowerThird ? (
            <div className="w-full rounded-[1.1cqw] border border-white/15 bg-black/70 px-[3.5cqw] py-[2cqw] text-center backdrop-blur-md">
              {liveState.lyricLayer.lines.map((line, i) => (
                <div
                  key={i}
                  className="text-[3.4cqw] font-extrabold uppercase leading-[1.2] tracking-[0.04em] text-white"
                  style={{ textShadow: '0 2px 10px rgba(0,0,0,0.45)' }}
                >
                  {line}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center">
              {liveState.lyricLayer.lines.map((line, i) => (
                <div
                  key={i}
                  className="text-[4.6cqw] font-extrabold uppercase leading-[1.16] tracking-[0.04em] text-white"
                  style={{ textShadow: '0 2px 12px rgba(0,0,0,0.52)' }}
                >
                  {line}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Optional Props Layer */}
      {liveState.propsVisible && (
        <div className="absolute top-[2.8cqw] right-[3cqw] z-20 rounded-[0.6cqw] border border-white/25 bg-black/55 px-[1.6cqw] py-[0.55cqw] text-[1.9cqw] font-semibold uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm">
          LIVE
        </div>
      )}

      {renderIdentifyBanner()}
    </div>
  )
}
