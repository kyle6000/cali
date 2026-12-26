import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import type {
  BackgroundLayerState,
  IdentifyPayload,
  LiveState,
  LyricLayerState,
  OutputKey,
  SlideImageData,
  TransitionConfig
} from '@shared/types'
import { DEFAULT_SLIDE_STYLE } from '@shared/types'
import { toSlideAssetUrl } from '@shared/mediaConstants'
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
  /** Shows operator-only error badges for missing/unsupported slide images */
  isOperatorPreview?: boolean
  /** Single-Audio-Leader flag: true on EXACTLY ONE window/preview to prevent double-audio echo */
  isAudioLeader?: boolean
  /** Optional operator callback to transcode an unsupported video codec to .webm */
  onTranscodeMedia?: (mediaId: string) => void
}

const ActiveVideoPlayer: React.FC<{
  src: string
  loop: boolean
  effectiveMuted: boolean
  volume: number
  paused: boolean
  onError: (e: React.SyntheticEvent<HTMLVideoElement, Event>) => void
}> = ({ src, loop, effectiveMuted, volume, paused, onError }) => {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const el = videoRef.current
    if (!el) return
    el.muted = effectiveMuted
    el.volume = Math.max(0, Math.min(1, volume))
    if (paused) {
      el.pause()
    } else {
      void el.play().catch((err) => {
        console.warn('[SlideStage] video.play() notice:', err?.message ?? err)
      })
    }
  }, [src, effectiveMuted, volume, paused])

  return (
    <video
      ref={videoRef}
      src={src}
      className="w-full h-full object-cover"
      autoPlay={!paused}
      loop={loop}
      muted={effectiveMuted}
      playsInline
      preload="auto"
      onError={onError}
    />
  )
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
  instant = false,
  isOperatorPreview = false,
  isAudioLeader = false,
  onTranscodeMedia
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
  const [videoError, setVideoError] = useState<{ src: string; reason: 'missing' | 'codec' } | null>(null)
  const [imageErrorPath, setImageErrorPath] = useState<string | null>(null)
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
    setVideoError(null)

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

  // --- Independent double-buffered Lyric / Image Layer ---
  const currentLyric: LyricLayerState = liveState.clearFlags.slideCleared
    ? { ...liveState.lyricLayer, itemId: null, slideId: null, lines: [], imageData: null }
    : liveState.lyricLayer
  const lyricSignature = `${currentLyric.slideId ?? 'none'}:${currentLyric.imageData?.assetId ?? ''}:${currentLyric.imageData?.relativePath ?? ''}:${currentLyric.lines.join('|')}:${currentLyric.triggerId}`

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

  // Sync live style/text/imageData edits immediately when signature didn't change
  useEffect(() => {
    setActiveLyric((prev) =>
      prev.slideId === currentLyric.slideId && prev.triggerId === currentLyric.triggerId
        ? currentLyric
        : prev
    )
  }, [currentLyric.style, currentLyric.lines, currentLyric.imageData])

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

  // ---- STAGE / CONFIDENCE MONITOR (Always 0ms cut, high-contrast fixed layout, no motion BG) ----
  if (mode === 'stage') {
    const stageImage = !liveState.clearFlags.slideCleared ? liveState.lyricLayer.imageData : null
    const hasLyrics = !liveState.clearFlags.slideCleared && liveState.lyricLayer.lines.length > 0
    const line1 = hasLyrics ? liveState.lyricLayer.lines[0] ?? '' : ''
    const line2 = hasLyrics ? liveState.lyricLayer.lines.slice(1).join(' ') : ''
    const nextText =
      liveState.nextSlideLines.length > 0
        ? liveState.nextSlideLines.map((l) => toSentenceCase(l)).join(' / ')
        : liveState.nextSlidePreview?.imageData
          ? liveState.nextSlidePreview.imageData.deckName
            ? `Slide ${liveState.nextSlidePreview.imageData.slideIndex ?? ''} · ${liveState.nextSlidePreview.imageData.deckName}`
            : liveState.nextSlidePreview.imageData.fileName
          : ''

    return (
      <div className={`stage-container relative w-full h-full overflow-hidden bg-black text-white ${className}`}>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-[3.8cqw] pt-[2.8cqw]">
          <span className="text-[2.6cqw] font-semibold uppercase tracking-[0.14em] text-zinc-500">
            {stageImage
              ? stageImage.deckName
                ? `SLIDE ${stageImage.slideIndex ?? ''} · ${stageImage.deckName}`
                : 'IMAGE SLIDE'
              : hasLyrics
                ? 'CURRENT SLIDE'
                : ''}
          </span>
          <span className="text-[2.8cqw] font-semibold text-zinc-300 tabular-nums">
            {clock}
          </span>
        </div>

        <div className="absolute inset-0 flex flex-col justify-center px-[4.2cqw] pt-[6cqw] pb-[10cqw]">
          {stageImage ? (
            <div className="flex flex-col items-center gap-[2cqw] h-full justify-center">
              <div className="relative h-[52%] aspect-video rounded-[0.6cqw] border border-zinc-700 overflow-hidden bg-zinc-950">
                <img
                  src={toSlideAssetUrl(stageImage.relativePath)}
                  alt={stageImage.fileName}
                  className="h-full w-full object-contain"
                  decoding="async"
                  draggable={false}
                />
              </div>
              {stageImage.speakerNotes ? (
                <p className="max-h-[34%] w-full overflow-hidden text-center text-[3.2cqw] font-medium leading-[1.25] text-amber-200">
                  {stageImage.speakerNotes}
                </p>
              ) : hasLyrics ? (
                <p className="text-[3.6cqw] font-bold text-studio-stageRed text-center">
                  {toSentenceCase(line1)}
                </p>
              ) : null}
            </div>
          ) : hasLyrics ? (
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

        {(hasLyrics || stageImage || liveState.stageMessage) && (
          <div className="absolute inset-x-0 bottom-0 px-[4.2cqw] pb-[3.2cqw]">
            {liveState.stageMessage ? (
              <div className="mb-[1.4cqw] rounded-[0.8cqw] border border-amber-400/60 bg-amber-500/20 px-[2.4cqw] py-[1.2cqw] text-[2.9cqw] font-semibold text-amber-200">
                MSG: {liveState.stageMessage}
              </div>
            ) : null}
            {(hasLyrics || stageImage) && (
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
    if (videoError?.src === bg.src) {
      // Suppress background error badge when foreground image/PPT slide has its own fallback badge
      if (!isOperatorPreview || (imageErrorPath === activeLyric.imageData?.relativePath && Boolean(activeLyric.imageData))) {
        return null
      }
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 text-zinc-400 gap-1.5 px-2 text-center">
          <AlertTriangle className="h-[5cqw] w-[5cqw] text-amber-400" />
          <span className="text-[2cqw] font-semibold uppercase tracking-wider">
            {videoError.reason === 'codec'
              ? 'Unsupported Codec — Convert to .webm'
              : 'Missing Video File'}
          </span>
          {videoError.reason === 'codec' && bg.mediaId && onTranscodeMedia && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onTranscodeMedia(bg.mediaId!)
              }}
              className="pointer-events-auto inline-flex items-center gap-1 rounded bg-indigo-600 px-[2cqw] py-[0.8cqw] text-[1.9cqw] font-semibold text-white hover:bg-indigo-500"
            >
              <RefreshCw className="h-[2cqw] w-[2cqw]" />
              Convert / Fix Codec
            </button>
          )}
        </div>
      )
    }
    const va = liveState.videoAudio ?? { enabled: true, muted: false, volume: 0.85, paused: false }
    const effectiveMuted =
      !isAudioLeader ||
      blackout ||
      !va.enabled ||
      va.muted ||
      bg.muted ||
      liveState.clearFlags.audioCleared
    return (
      <ActiveVideoPlayer
        src={bg.src}
        loop={bg.loop}
        effectiveMuted={effectiveMuted}
        volume={va.volume}
        paused={Boolean(va.paused || blackout)}
        onError={(e) => {
          const mediaErr = e.currentTarget.error
          const code = mediaErr?.code
          // MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED (4) or MEDIA_ERR_DECODE (3)
          const isCodec = code === 3 || code === 4
          console.error(
            `[SlideStage] <video> error — src=${bg.src}, code=${code ?? 'unknown'}, msg=${mediaErr?.message ?? ''}`
          )
          setVideoError({ src: bg.src, reason: isCodec ? 'codec' : 'missing' })
        }}
      />
    )
  }

  const renderSlideImageAndOverlay = (layer: LyricLayerState): React.ReactNode => {
    const imgData = layer.imageData
    const hasImage = Boolean(imgData?.relativePath)
    const hasLines = Boolean(layer.lines && layer.lines.length > 0)
    if (!hasImage && !hasLines) return null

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

    const hasMotionBg = allowMedia && Boolean(activeBg.mediaId && activeBg.src)

    const imageNode = hasImage && imgData ? (
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          backgroundColor: hasMotionBg ? 'transparent' : imgData.bgColor || '#000000'
        }}
      >
        {imageErrorPath === imgData.relativePath ? (
          isOperatorPreview ? (
            <div className="flex flex-col items-center justify-center gap-1.5 px-4 text-center text-amber-300">
              <AlertTriangle className="h-[5cqw] w-[5cqw]" />
              <span className="text-[2cqw] font-semibold">
                Format unsupported or missing file — convert to PNG or JPG
              </span>
            </div>
          ) : null
        ) : (
          <img
            src={toSlideAssetUrl(imgData.relativePath)}
            alt={imgData.fileName}
            decoding="async"
            draggable={false}
            onError={() => {
              const failedUrl = toSlideAssetUrl(imgData.relativePath)
              console.error(
                `[SlideStage] <img> error — url=${failedUrl}, relativePath=${imgData.relativePath}`
              )
              setImageErrorPath(imgData.relativePath)
            }}
            className={`h-full w-full ${imgData.fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          />
        )}
      </div>
    ) : null

    if (isLowerThird && hasLines) {
      const cappedFont = Math.min(44, style.fontSize)
      return (
        <>
          {imageNode}
          <div className="absolute inset-0 z-10 flex items-end justify-center pb-[6cqw] px-[6cqw]">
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
        </>
      )
    }

    return (
      <>
        {imageNode}
        {hasLines && (
          <div className={`absolute inset-0 z-10 flex flex-col px-[7cqw] ${justifyCls} ${alignItemsCls}`}>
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
                  style={{ textShadow: '0 2px 14px rgba(0,0,0,0.68)' }}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        )}
      </>
    )
  }

  const effectiveDimOpacity =
    allowMedia && activeBg.mediaId && activeBg.src
      ? typeof activeBg.dimOpacity === 'number'
        ? Math.max(0, Math.min(85, activeBg.dimOpacity)) / 100
        : activeLyric.lines.length > 0 && !activeLyric.imageData
          ? 0.25
          : 0
      : 0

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
          {effectiveDimOpacity > 0 && (
            <div
              className="pointer-events-none absolute inset-0 z-[5] transition-opacity duration-200"
              style={{ backgroundColor: `rgba(0,0,0,${effectiveDimOpacity})` }}
            />
          )}
        </>
      )}

      {/* Layer 2: Foreground Image / Lyric Overlay (Double-Buffered) */}
      <div className="absolute inset-0 z-10 overflow-hidden">
        {prevLyric && (prevLyric.lines.length > 0 || prevLyric.imageData) && (
          <div
            key={`ly-out-${lyricAnimKey}`}
            className="absolute inset-0"
            style={getTransitionAnimStyle('out', lyricTx)}
          >
            {renderSlideImageAndOverlay(prevLyric)}
          </div>
        )}
        {(activeLyric.lines.length > 0 || activeLyric.imageData) && (
          <div
            key={`ly-in-${lyricAnimKey}`}
            className="absolute inset-0"
            style={!shouldBypassTransition && lyricAnimKey > 0 ? getTransitionAnimStyle('in', lyricTx) : undefined}
          >
            {renderSlideImageAndOverlay(activeLyric)}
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

interface NextMediaPreloaderProps {
  nextBackgroundLayer?: BackgroundLayerState | null
  nextImageData?: SlideImageData | null
  hoveredBackgroundLayer?: BackgroundLayerState | null
  hoveredImageData?: SlideImageData | null
}

/**
 * Lightweight offscreen preloader warming ONLY the immediate upcoming slide
 * (plus at most one debounced hovered tile in Show mode) for zero-delay live switches.
 */
export const NextMediaPreloader: React.FC<NextMediaPreloaderProps> = ({
  nextBackgroundLayer,
  nextImageData,
  hoveredBackgroundLayer,
  hoveredImageData
}) => {
  const gifTargets = [
    nextBackgroundLayer?.type === 'gif' ? nextBackgroundLayer.src : null,
    hoveredBackgroundLayer?.type === 'gif' && hoveredBackgroundLayer.src !== nextBackgroundLayer?.src
      ? hoveredBackgroundLayer.src
      : null
  ].filter((v): v is string => Boolean(v))

  const videoTargets = [
    nextBackgroundLayer?.type === 'video' && nextBackgroundLayer.mediaId
      ? { id: nextBackgroundLayer.mediaId, src: nextBackgroundLayer.src }
      : null,
    hoveredBackgroundLayer?.type === 'video' &&
    hoveredBackgroundLayer.mediaId &&
    hoveredBackgroundLayer.mediaId !== nextBackgroundLayer?.mediaId
      ? { id: hoveredBackgroundLayer.mediaId, src: hoveredBackgroundLayer.src }
      : null
  ].filter((v): v is { id: string; src: string } => Boolean(v))

  const imgTargets = [
    nextImageData?.relativePath ? toSlideAssetUrl(nextImageData.relativePath) : null,
    hoveredImageData?.relativePath &&
    hoveredImageData.relativePath !== nextImageData?.relativePath
      ? toSlideAssetUrl(hoveredImageData.relativePath)
      : null
  ].filter((v): v is string => Boolean(v))

  useEffect(() => {
    gifTargets.forEach((src) => {
      const img = new Image()
      img.decoding = 'sync'
      img.src = src
    })
    imgTargets.forEach((src) => {
      const img = new Image()
      img.decoding = 'async'
      img.src = src
    })
  }, [gifTargets.join('|'), imgTargets.join('|')])

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        left: '-9999px',
        top: '-9999px',
        width: 1,
        height: 1,
        opacity: 0.001,
        pointerEvents: 'none',
        overflow: 'hidden'
      }}
    >
      {videoTargets.map((v) => (
        <video key={v.id} src={v.src} preload="auto" muted playsInline />
      ))}
      {gifTargets.map((src) => (
        <img key={src} src={src} alt="" decoding="sync" />
      ))}
      {imgTargets.map((src) => (
        <img key={src} src={src} alt="" decoding="async" />
      ))}
    </div>
  )
}
