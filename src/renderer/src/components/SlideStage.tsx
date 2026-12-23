import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type {
  BackgroundLayerState,
  IdentifyPayload,
  LiveState,
  LyricLayerState,
  OutputKey,
  TransitionConfig
} from '@shared/types'
import { DEFAULT_SLIDE_STYLE } from '@shared/types'
import { getPresetClassName } from '../utils/media'
import { useClock } from '../hooks/useClock'
import { resolveFontFamily } from '@shared/fonts'
import {
  DEFAULT_MEDIA_TRANSITION,
  DEFAULT_SLIDE_TRANSITION,
  getEasingCss,
  resolveEffectiveTransition
} from '@shared/transitions'

interface SlideStageProps {
  mode: OutputKey
  liveState: LiveState
  className?: string
  identify?: IdentifyPayload | null
  showPreviewTransparentGrid?: boolean
  blackout?: boolean
  instant?: boolean
}

function toSentenceCase(text: string): string {
  if (!text) return ''
  const lower = text.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function getTransitionAnimStyle(
  role: 'in' | 'out',
  config: TransitionConfig
): React.CSSProperties {
  if (config.effect === 'cut' || config.durationMs <= 0) {
    return {}
  }
  const name = `tx-${role}-${config.effect}`
  const easing = getEasingCss(config.easing)
  return {
    animationName: name,
    animationDuration: `${config.durationMs}ms`,
    animationDelay: `${config.delayMs}ms`,
    animationTimingFunction: easing,
    animationFillMode: 'both',
    willChange: 'transform, opacity'
  }
}

export const SlideStage: React.FC<SlideStageProps> = ({
  mode,
  liveState,
  className = '',
  identify = null,
  showPreviewTransparentGrid = false,
  blackout = false,
  instant = false
}) => {
  const clock = useClock(mode === 'stage')

  const isStage = mode === 'stage'
  const shouldBypassTransition = instant || blackout || isStage

  // --- Independent double-buffered Background Layer ---
  const currentBg: BackgroundLayerState = liveState.clearFlags.mediaCleared
    ? { ...liveState.backgroundLayer, mediaId: null, src: '' }
    : liveState.backgroundLayer
  const bgSignature = `${currentBg.mediaId ?? 'none'}:${currentBg.src}:${currentBg.triggerId}`

  const [prevBg, setPrevBg] = useState<BackgroundLayerState | null>(null)
  const [activeBg, setActiveBg] = useState<BackgroundLayerState>(currentBg)
  const [bgTx, setBgTx] = useState<TransitionConfig>(DEFAULT_MEDIA_TRANSITION)
  const [bgAnimKey, setBgAnimKey] = useState(0)
  const [videoErrorSrc, setVideoErrorSrc] = useState<string | null>(null)
  const prevBgSigRef = useRef(bgSignature)
  const bgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (prevBgSigRef.current === bgSignature) {
      setActiveBg(currentBg)
      return
    }
    const previous = activeBg
    prevBgSigRef.current = bgSignature
    if (bgTimerRef.current) {
      clearTimeout(bgTimerRef.current)
      bgTimerRef.current = null
    }
    const effective = resolveEffectiveTransition(
      currentBg.transition,
      liveState.transitionConfig?.media ?? DEFAULT_MEDIA_TRANSITION
    )
    setActiveBg(currentBg)
    setBgTx(effective)
    setBgAnimKey((k) => k + 1)
    setVideoErrorSrc(null)

    if (shouldBypassTransition || effective.effect === 'cut' || effective.durationMs <= 0) {
      setPrevBg(null)
      return
    }

    setPrevBg(previous)
    const totalMs = effective.durationMs + effective.delayMs + 40
    bgTimerRef.current = setTimeout(() => {
      setPrevBg(null)
      bgTimerRef.current = null
    }, totalMs)
  }, [bgSignature])

  useEffect(() => {
    return () => {
      if (bgTimerRef.current) clearTimeout(bgTimerRef.current)
    }
  }, [])

  // --- Independent double-buffered Lyric Layer ---
  const currentLyric: LyricLayerState = liveState.clearFlags.slideCleared
    ? { ...liveState.lyricLayer, itemId: null, slideId: null, lines: [] }
    : liveState.lyricLayer
  const lyricSignature = `${currentLyric.slideId ?? 'none'}:${currentLyric.lines.join('|')}:${currentLyric.triggerId}`

  const [prevLyric, setPrevLyric] = useState<LyricLayerState | null>(null)
  const [activeLyric, setActiveLyric] = useState<LyricLayerState>(currentLyric)
  const [lyricTx, setLyricTx] = useState<TransitionConfig>(DEFAULT_SLIDE_TRANSITION)
  const [lyricAnimKey, setLyricAnimKey] = useState(0)
  const prevLyricSigRef = useRef(lyricSignature)
  const lyricTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (prevLyricSigRef.current === lyricSignature) {
      // Keep typography/edits synchronized live without re-triggering transition
      setActiveLyric(currentLyric)
      return
    }
    const previous = activeLyric
    prevLyricSigRef.current = lyricSignature
    if (lyricTimerRef.current) {
      clearTimeout(lyricTimerRef.current)
      lyricTimerRef.current = null
    }
    const effective = resolveEffectiveTransition(
      currentLyric.transition,
      liveState.transitionConfig?.slide ?? DEFAULT_SLIDE_TRANSITION
    )
    setActiveLyric(currentLyric)
    setLyricTx(effective)
    setLyricAnimKey((k) => k + 1)

    if (shouldBypassTransition || effective.effect === 'cut' || effective.durationMs <= 0) {
      setPrevLyric(null)
      return
    }

    setPrevLyric(previous)
    const totalMs = effective.durationMs + effective.delayMs + 40
    lyricTimerRef.current = setTimeout(() => {
      setPrevLyric(null)
      lyricTimerRef.current = null
    }, totalMs)
  }, [lyricSignature])

  // Sync live style/text edits immediately when signature didn't change
  useEffect(() => {
    setActiveLyric((prev) =>
      prev.slideId === currentLyric.slideId && prev.triggerId === currentLyric.triggerId
        ? currentLyric
        : prev
    )
  }, [currentLyric.style, currentLyric.lines])

  useEffect(() => {
    return () => {
      if (lyricTimerRef.current) clearTimeout(lyricTimerRef.current)
    }
  }, [])

  // --- Instant 0ms Emergency Black Screen ---
  if (blackout) {
    return <div className={`w-full h-full bg-black ${className}`} />
  }

  const renderIdentifyBanner = (): React.ReactNode => {
    if (!identify || !identify.active) return null
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm">
        <div className="flex flex-col items-center rounded-xl border-2 border-indigo-400/80 bg-[#111113]/95 px-[4cqw] py-[2.5cqw] text-center shadow-2xl">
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

  // ---- STAGE / CONFIDENCE MONITOR (Always 0ms cut, high-contrast fixed layout) ----
  if (mode === 'stage') {
    const hasLyrics = !liveState.clearFlags.slideCleared && liveState.lyricLayer.lines.length > 0
    const line1 = hasLyrics ? liveState.lyricLayer.lines[0] ?? '' : ''
    const line2 = hasLyrics ? liveState.lyricLayer.lines.slice(1).join(' ') : ''
    const nextText =
      liveState.nextSlideLines.length > 0
        ? liveState.nextSlideLines.map((l) => toSentenceCase(l)).join(' / ')
        : ''

    return (
      <div className={`stage-container relative w-full h-full overflow-hidden bg-black text-white ${className}`}>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-[3.8cqw] pt-[2.8cqw]">
          <span className="text-[2.6cqw] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {hasLyrics ? 'CURRENT SLIDE' : ''}
          </span>
          <span className="text-[2.8cqw] font-semibold text-zinc-300 tabular-nums">
            {clock}
          </span>
        </div>

        <div className="absolute inset-0 flex flex-col justify-center px-[4.2cqw]">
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
          ) : null}
        </div>

        {(hasLyrics || liveState.stageMessage) && (
          <div className="absolute inset-x-0 bottom-0 px-[4.2cqw] pb-[3.2cqw]">
            {liveState.stageMessage ? (
              <div className="mb-[1.4cqw] rounded-[0.8cqw] border border-amber-400/60 bg-amber-500/20 px-[2.4cqw] py-[1.2cqw] text-[2.9cqw] font-semibold text-amber-200">
                MSG: {liveState.stageMessage}
              </div>
            ) : null}
            {hasLyrics && (
              <div className="flex items-baseline gap-[1.4cqw] border-t border-zinc-800/80 pt-[1.5cqw]">
                <span className="shrink-0 text-[2.5cqw] font-bold uppercase tracking-[0.12em] text-zinc-500">
                  NEXT:
                </span>
                <span className="truncate text-[2.8cqw] font-medium text-zinc-400">
                  {nextText || 'End of item'}
                </span>
              </div>
            )}
          </div>
        )}

        {renderIdentifyBanner()}
      </div>
    )
  }

  // ---- AUDIENCE / MAIN & STREAM / ALT OUTPUT ----
  const isStream = mode === 'stream'
  const isLowerThird = isStream && liveState.streamStyle === 'lower-third'
  const streamBg = isStream ? liveState.streamBgMode : 'solid'
  const allowMedia = !isStream || streamBg === 'solid'

  let baseBgClass = 'bg-black'
  if (isStream && streamBg === 'chroma') {
    baseBgClass = 'bg-[#00FF00]'
  } else if (isStream && streamBg === 'transparent') {
    baseBgClass = showPreviewTransparentGrid ? 'studio-checkerboard' : 'bg-transparent'
  }

  const renderMediaContent = (bg: BackgroundLayerState): React.ReactNode => {
    if (!bg.mediaId || !bg.src) return null
    if (bg.type === 'gradient') {
      return (
        <div
          className={`motion-bg-base w-full h-full ${getPresetClassName(bg.preset || bg.src)}`}
        />
      )
    }
    if (bg.type === 'gif') {
      return (
        <img
          src={bg.src}
          alt={bg.label ?? 'Background GIF'}
          className="w-full h-full object-cover"
          draggable={false}
        />
      )
    }
    if (videoErrorSrc === bg.src) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 text-zinc-400 gap-1">
          <AlertTriangle className="h-[5cqw] w-[5cqw] text-amber-400" />
          <span className="text-[2cqw] font-semibold uppercase tracking-wider">
            Unsupported Codec / Missing Video
          </span>
        </div>
      )
    }
    return (
      <video
        src={bg.src}
        className="w-full h-full object-cover"
        autoPlay
        loop={bg.loop}
        muted={bg.muted || liveState.clearFlags.audioCleared}
        playsInline
        onError={() => setVideoErrorSrc(bg.src)}
      />
    )
  }

  const renderLyricContent = (layer: LyricLayerState): React.ReactNode => {
    if (!layer.lines || layer.lines.length === 0) return null
    const style = layer.style ?? DEFAULT_SLIDE_STYLE
    const fontFamily = resolveFontFamily(style.fontFamily)
    const textAlign = style.textAlign ?? 'center'
    const verticalAlign = style.verticalAlign ?? 'middle'

    const justifyCls =
      verticalAlign === 'top'
        ? 'justify-start pt-[8cqw]'
        : verticalAlign === 'bottom'
          ? 'justify-end pb-[8cqw]'
          : 'justify-center'

    const alignItemsCls =
      textAlign === 'left'
        ? 'items-start text-left'
        : textAlign === 'right'
          ? 'items-end text-right'
          : 'items-center text-center'

    if (isLowerThird) {
      const cappedFont = Math.min(44, style.fontSize)
      return (
        <div className="absolute inset-0 flex items-end justify-center pb-[6cqw] px-[6cqw]">
          <div className="w-full overflow-hidden rounded-[1.1cqw] border border-white/15 bg-black/70 px-[3.5cqw] py-[2cqw] backdrop-blur-md">
            <div
              className={`flex flex-col ${alignItemsCls}`}
              style={{
                fontFamily,
                fontSize: `calc((${cappedFont} / 1280) * 100cqw)`
              }}
            >
              {layer.lines.map((line, i) => (
                <div
                  key={i}
                  className="font-extrabold uppercase leading-[1.2] tracking-[0.03em] text-white"
                  style={{ textShadow: '0 2px 10px rgba(0,0,0,0.45)' }}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )
    }

    return (
      <div className={`absolute inset-0 flex flex-col px-[7cqw] ${justifyCls} ${alignItemsCls}`}>
        <div
          className={`flex flex-col ${alignItemsCls} max-w-full`}
          style={{
            fontFamily,
            fontSize: `calc((${style.fontSize} / 1280) * 100cqw)`
          }}
        >
          {layer.lines.map((line, i) => (
            <div
              key={i}
              className="font-extrabold leading-[1.16] tracking-[0.02em] text-white break-words max-w-full"
              style={{ textShadow: '0 2px 14px rgba(0,0,0,0.58)' }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className={`stage-container relative w-full h-full overflow-hidden ${baseBgClass} ${className}`}>
      {/* Layer 1: Background Media (Double-Buffered) */}
      {allowMedia && (
        <>
          {prevBg && prevBg.mediaId && prevBg.src && (
            <div
              key={`bg-out-${bgAnimKey}`}
              className="absolute inset-0"
              style={getTransitionAnimStyle('out', bgTx)}
            >
              {renderMediaContent(prevBg)}
            </div>
          )}
          {activeBg.mediaId && activeBg.src && (
            <div
              key={`bg-in-${bgAnimKey}`}
              className="absolute inset-0"
              style={!shouldBypassTransition && bgAnimKey > 0 ? getTransitionAnimStyle('in', bgTx) : undefined}
            >
              {renderMediaContent(activeBg)}
            </div>
          )}
        </>
      )}

      {/* Layer 2: Foreground Lyric Overlay (Double-Buffered) */}
      <div className="absolute inset-0 z-10 overflow-hidden">
        {prevLyric && prevLyric.lines.length > 0 && (
          <div
            key={`ly-out-${lyricAnimKey}`}
            className="absolute inset-0"
            style={getTransitionAnimStyle('out', lyricTx)}
          >
            {renderLyricContent(prevLyric)}
          </div>
        )}
        {activeLyric.lines.length > 0 && (
          <div
            key={`ly-in-${lyricAnimKey}`}
            className="absolute inset-0"
            style={!shouldBypassTransition && lyricAnimKey > 0 ? getTransitionAnimStyle('in', lyricTx) : undefined}
          >
            {renderLyricContent(activeLyric)}
          </div>
        )}
      </div>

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
