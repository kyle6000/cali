import React, { useState } from 'react'
import {
  ExternalLink,
  Snowflake,
  XCircle,
  Eraser,
  ImageOff,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Tag,
  MessageSquare,
  Send,
  X,
  Film,
  Type,
  MonitorOff,
  EyeOff,
  Eye,
  ChevronDown,
  ChevronRight
} from 'lucide-react'
import type {
  AppState,
  AudioLeader,
  ClearTarget,
  LiveState,
  OutputKey,
  StreamBgMode,
  StreamStyle,
  VideoAudioState
} from '@shared/types'
import { SlideStage } from './SlideStage'

interface PreviewSidebarProps {
  state: AppState
  onToggleOutput: (key: OutputKey) => void
  onToggleFreeze: (key: OutputKey) => void
  onSetBlackout: (key: OutputKey | 'all', blackout: boolean) => void
  onSetHidden: (key: OutputKey | 'all', hidden: boolean) => void
  onClearLayer: (target: ClearTarget) => void
  onStepNext: () => void
  onSetStreamStyle: (style: StreamStyle) => void
  onSetStreamBgMode: (mode: StreamBgMode) => void
  onToggleProps: () => void
  onSetStageMessage: (msg: string | null) => void
  onSetVideoAudio: (partial: Partial<VideoAudioState>) => void
  onTranscodeMedia: (mediaId: string) => void
  onOpenScreens: () => void
}

export const PreviewSidebar: React.FC<PreviewSidebarProps> = ({
  state,
  onToggleOutput,
  onToggleFreeze,
  onSetBlackout,
  onSetHidden,
  onClearLayer,
  onStepNext,
  onSetStreamStyle,
  onSetStreamBgMode,
  onToggleProps,
  onSetStageMessage,
  onSetVideoAudio,
  onTranscodeMedia,
  onOpenScreens
}) => {
  const [msgOpen, setMsgOpen] = useState(false)
  const [msgDraft, setMsgDraft] = useState(state.liveState.stageMessage ?? '')
  const [nextCollapsed, setNextCollapsed] = useState(false)

  const handleSendMessage = (e: React.FormEvent): void => {
    e.preventDefault()
    onSetStageMessage(msgDraft.trim() || null)
    if (!msgDraft.trim()) setMsgOpen(false)
  }

  const liveBgLabel = state.liveState.clearFlags.mediaCleared
    ? 'Cleared'
    : state.liveState.backgroundLayer.label ?? 'Background'

  const liveLyricLabel = state.liveState.clearFlags.slideCleared
    ? 'Cleared'
    : state.liveState.lyricLayer.lines[0] ?? 'None'

  const anyBlackout =
    state.outputs.main.blackout || state.outputs.stream.blackout || state.outputs.stage.blackout
  const anyEnabled =
    state.outputs.main.enabled || state.outputs.stream.enabled || state.outputs.stage.enabled
  const anyHidden =
    state.outputs.main.hidden || state.outputs.stream.hidden || state.outputs.stage.hidden

  // Strict Single-Audio-Leader rule (zero echo!)
  const audioLeader: AudioLeader =
    state.outputs.main.enabled && !state.outputs.main.hidden && !state.outputs.main.blackout
      ? 'output-main'
      : !state.outputs.main.blackout
        ? 'control-preview'
        : 'none'
  const isVideoLive =
    !state.liveState.clearFlags.mediaCleared &&
    state.liveState.backgroundLayer.type === 'video' &&
    Boolean(state.liveState.backgroundLayer.mediaId)
  const va = state.liveState.videoAudio ?? { enabled: true, muted: false, volume: 0.85, paused: false }
  const isEffectivelyMuted =
    !va.enabled || va.muted || state.liveState.backgroundLayer.muted || state.liveState.clearFlags.audioCleared

  const nextPreview = state.liveState.nextSlidePreview
  const hasNextContent =
    nextPreview && !nextPreview.isEndOfItem && (nextPreview.lines.length > 0 || Boolean(nextPreview.imageData))
  const nextLiveState: LiveState | null = hasNextContent && nextPreview
    ? {
        ...state.liveState,
        clearFlags: {
          ...state.liveState.clearFlags,
          slideCleared: false,
          mediaCleared: nextPreview.backgroundAction === 'clear' || !nextPreview.backgroundLayer
        },
        backgroundLayer: nextPreview.backgroundLayer ?? {
          ...state.liveState.backgroundLayer,
          mediaId: null,
          src: ''
        },
        lyricLayer: {
          itemId: nextPreview.itemId,
          slideId: nextPreview.slideId,
          lines: nextPreview.lines,
          imageData: nextPreview.imageData ?? null,
          groupLabel: nextPreview.groupLabel,
          groupColor: nextPreview.groupColor,
          style: nextPreview.style,
          triggerId: 0
        }
      }
    : null

  const renderPreviewCard = (
    key: OutputKey,
    title: string,
    extraControls?: React.ReactNode
  ): React.ReactNode => {
    const cfg = state.outputs[key]
    const dotClass = cfg.blackout
      ? 'bg-red-500 shadow-[0_0_5px_rgba(239,68,68,0.85)]'
      : cfg.hidden
        ? 'bg-slate-400'
        : cfg.frozen
          ? 'bg-amber-400'
          : cfg.enabled
            ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.8)]'
            : 'bg-zinc-600'

    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-1 px-0.5">
          <div className="flex items-center gap-1 min-w-0">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
            <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
              {title}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onSetBlackout(key, !cfg.blackout)}
              title={cfg.blackout ? 'Disable black screen' : 'Black screen (instant 0ms)'}
              className={`rounded p-0.5 transition-colors ${
                cfg.blackout
                  ? 'bg-red-600/30 text-red-300'
                  : 'text-zinc-500 hover:bg-studio-panel hover:text-red-300'
              }`}
            >
              <MonitorOff className="h-3 w-3" />
            </button>
            <button
              type="button"
              disabled={!cfg.enabled}
              onClick={() => onSetHidden(key, !cfg.hidden)}
              title={cfg.hidden ? 'Show output window' : 'Hide output window'}
              className={`rounded p-0.5 transition-colors disabled:opacity-30 ${
                cfg.hidden
                  ? 'bg-slate-600/40 text-slate-200'
                  : 'text-zinc-500 hover:bg-studio-panel hover:text-zinc-200'
              }`}
            >
              {cfg.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={() => onToggleFreeze(key)}
              title={cfg.frozen ? 'Unfreeze output' : 'Freeze output frame'}
              className={`rounded p-0.5 transition-colors ${
                cfg.frozen
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-zinc-500 hover:bg-studio-panel hover:text-zinc-200'
              }`}
            >
              <Snowflake className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => onToggleOutput(key)}
              onContextMenu={(e) => {
                e.preventDefault()
                onOpenScreens()
              }}
              title={cfg.enabled ? 'Close output window' : 'Pop out live output window'}
              className={`rounded p-0.5 transition-colors ${
                cfg.enabled
                  ? 'text-emerald-400 hover:bg-emerald-500/15'
                  : 'text-zinc-500 hover:bg-studio-panel hover:text-zinc-200'
              }`}
            >
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-[5px] border border-studio-border bg-black shadow-inner">
          <SlideStage
            mode={key}
            liveState={state.liveState}
            showPreviewTransparentGrid={key === 'stream'}
            blackout={cfg.blackout}
            isOperatorPreview={true}
            isAudioLeader={key === 'main' && audioLeader === 'control-preview'}
            onTranscodeMedia={onTranscodeMedia}
          />
          {cfg.blackout && (
            <div className="pointer-events-none absolute left-1.5 top-1.5 rounded border border-red-500/60 bg-black/85 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-red-400">
              Blacked Out
            </div>
          )}
          {!cfg.blackout && cfg.hidden && (
            <div className="pointer-events-none absolute left-1.5 top-1.5 rounded border border-slate-400/50 bg-black/85 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-300">
              Hidden
            </div>
          )}
          {!cfg.blackout && cfg.frozen && (
            <div className="pointer-events-none absolute right-1.5 top-1.5 rounded border border-amber-400/50 bg-black/75 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-amber-300">
              Frozen
            </div>
          )}
        </div>

        {extraControls}
      </div>
    )
  }

  return (
    <aside className="flex w-[23%] min-w-[260px] max-w-[340px] shrink-0 flex-col border-l border-studio-border bg-studio-sidebar">
      <div className="studio-scroll flex-1 min-h-0 space-y-2.5 overflow-y-auto p-2.5">
        {/* Preview 1: Audience / Main */}
        {renderPreviewCard(
          'main',
          'Audience / Main',
          isVideoLive ? (
            <div className="flex items-center gap-1.5 rounded border border-studio-border bg-studio-chrome px-2 py-1 mt-1">
              <button
                type="button"
                onClick={() => onSetVideoAudio({ paused: !va.paused })}
                title={va.paused ? 'Play video' : 'Pause video'}
                className="rounded p-0.5 text-zinc-200 hover:bg-studio-panel hover:text-white"
              >
                {va.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={() => onSetVideoAudio({ muted: !va.muted, enabled: true })}
                title={isEffectivelyMuted ? 'Unmute video audio' : 'Mute video audio'}
                className={`rounded p-0.5 transition-colors ${
                  isEffectivelyMuted
                    ? 'text-zinc-500 hover:text-white'
                    : 'text-emerald-400 hover:text-emerald-300'
                }`}
              >
                {isEffectivelyMuted ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(va.volume * 100)}
                onChange={(e) => onSetVideoAudio({ volume: Number(e.target.value) / 100, muted: false, enabled: true })}
                className="flex-1 min-w-0 accent-emerald-500"
              />
              <span
                className={`shrink-0 rounded px-1 py-0.5 text-[7.5px] font-bold uppercase tracking-wider ${
                  isEffectivelyMuted
                    ? 'bg-zinc-800 text-zinc-500'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {isEffectivelyMuted
                  ? 'MUTED'
                  : audioLeader === 'output-main'
                    ? 'SOUND · MAIN'
                    : 'SOUND · PREVIEW'}
              </span>
            </div>
          ) : undefined
        )}

        {/* Dedicated NEXT SLIDE · AUDIENCE / MAIN preview */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setNextCollapsed((c) => !c)}
            className="flex w-full items-center justify-between px-0.5 text-left"
          >
            <span className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider text-indigo-300">
              {nextCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              Next Slide · Main
            </span>
            <span className="flex items-center gap-1">
              {state.outputs.main.blackout && (
                <span className="rounded bg-red-500/20 px-1 text-[7.5px] font-bold uppercase text-red-300">
                  Main Black
                </span>
              )}
              {state.outputs.main.hidden && (
                <span className="rounded bg-slate-600/40 px-1 text-[7.5px] font-bold uppercase text-slate-300">
                  Main Hidden
                </span>
              )}
              {nextPreview?.groupLabel && (
                <span
                  className="flex items-center gap-1 text-[8.5px] font-semibold text-zinc-400"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: nextPreview.groupColor }}
                  />
                  {nextPreview.groupLabel}
                  {nextPreview.slideIndex ? ` #${nextPreview.slideIndex}` : ''}
                </span>
              )}
            </span>
          </button>

          {!nextCollapsed && (
            <button
              type="button"
              disabled={!nextLiveState}
              onClick={onStepNext}
              title={nextLiveState ? 'Click to advance live to this slide' : 'No upcoming slide'}
              className="relative aspect-video w-full overflow-hidden rounded-[5px] border-2 border-[#4E52B5]/70 bg-black text-left transition-colors hover:border-[#6B6FD6] disabled:border-studio-border disabled:cursor-default"
            >
              {nextLiveState ? (
                <SlideStage mode="main" liveState={nextLiveState} instant={true} isOperatorPreview={true} />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#0B0B0D] text-[9.5px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                  No Upcoming Slide
                </div>
              )}
            </button>
          )}
        </div>

        {/* Preview 2: Stream / Alt Output */}
        {renderPreviewCard(
          'stream',
          'Stream / Alt Output',
          <div className="flex items-center justify-between gap-1 pt-0.5">
            <div className="flex rounded border border-studio-border bg-studio-chrome p-0.5">
              {(['fullscreen', 'lower-third'] as StreamStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onSetStreamStyle(style)}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-semibold transition-colors ${
                    state.liveState.streamStyle === style
                      ? 'bg-studio-active text-white'
                      : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {style === 'fullscreen' ? 'Full' : 'Lower-3rd'}
                </button>
              ))}
            </div>

            <div className="flex rounded border border-studio-border bg-studio-chrome p-0.5">
              {(['solid', 'chroma', 'transparent'] as StreamBgMode[]).map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => onSetStreamBgMode(bg)}
                  className={`rounded px-1.5 py-0.5 text-[9px] font-semibold capitalize transition-colors ${
                    state.liveState.streamBgMode === bg
                      ? bg === 'chroma'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-studio-panel text-white'
                      : 'text-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  {bg === 'transparent' ? 'Alpha' : bg}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Preview 3: Stage Display (Confidence Monitor) */}
        {renderPreviewCard('stage', 'Stage Display')}
      </div>

      {/* Bottom Active Layers + Clear Rack */}
      <div className="shrink-0 space-y-2 border-t border-studio-border bg-[#131316] p-2.5">
        <div className="grid grid-cols-2 gap-1.5 text-[9.5px]">
          <div className="flex items-center gap-1.5 rounded border border-studio-border bg-studio-chrome px-2 py-1 min-w-0">
            <Film className="h-3 w-3 shrink-0 text-cyan-400" />
            <span className="truncate text-zinc-300" title={liveBgLabel}>
              {liveBgLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded border border-studio-border bg-studio-chrome px-2 py-1 min-w-0">
            <Type className="h-3 w-3 shrink-0 text-red-400" />
            <span className="truncate text-zinc-300" title={liveLyricLabel}>
              {liveLyricLabel}
            </span>
          </div>
        </div>

        {msgOpen && (
          <form onSubmit={handleSendMessage} className="flex items-center gap-1">
            <input
              type="text"
              value={msgDraft}
              onChange={(e) => setMsgDraft(e.target.value)}
              placeholder="Push message to Stage Display…"
              autoFocus
              className="flex-1 min-w-0 rounded border border-amber-500/50 bg-studio-chrome px-2 py-1 text-[10.5px] text-white placeholder-zinc-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-amber-500/80 p-1 text-black hover:bg-amber-400"
              title="Send to Stage"
            >
              <Send className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMsgDraft('')
                onSetStageMessage(null)
                setMsgOpen(false)
              }}
              className="rounded border border-studio-border bg-studio-panel p-1 text-zinc-400 hover:text-white"
              title="Clear & close"
            >
              <X className="h-3 w-3" />
            </button>
          </form>
        )}

        {/* Global Black All / Hide All */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSetBlackout('all', !anyBlackout)}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-bold transition-colors ${
              anyBlackout
                ? 'border-red-500 bg-red-600/30 text-red-200 hover:bg-red-600/40'
                : 'border-red-500/40 bg-studio-panel text-red-300 hover:bg-red-500/20'
            }`}
            title="Black All Outputs (Shift+F2)"
          >
            <MonitorOff className="h-3 w-3" />
            {anyBlackout ? 'Unblack All' : 'Black All'}
          </button>
          <button
            type="button"
            disabled={!anyEnabled}
            onClick={() => onSetHidden('all', !anyHidden)}
            className={`flex items-center justify-center gap-1 rounded border py-1 text-[10px] font-semibold transition-colors disabled:opacity-35 ${
              anyHidden
                ? 'border-slate-400 bg-slate-600/30 text-white'
                : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
            }`}
            title="Hide/Show All Output Windows (Shift+F6)"
          >
            {anyHidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            {anyHidden ? 'Show All' : 'Hide All'}
          </button>
        </div>

        {/* Quick-Control Clear Rack */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onClearLayer('all')}
            className="flex items-center justify-center gap-1 rounded border border-red-500/55 bg-red-500/15 py-1.5 text-[10px] font-bold text-red-300 hover:bg-red-500/25 transition-colors"
            title="Clear All Layers (F1)"
          >
            <XCircle className="h-3 w-3" />
            Clear All
          </button>
          <button
            type="button"
            onClick={() => onClearLayer('slide')}
            className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold transition-colors ${
              state.liveState.clearFlags.slideCleared
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
            }`}
            title="Clear Lyric Slide (Esc)"
          >
            <Eraser className="h-3 w-3" />
            Clear Slide
          </button>
          <button
            type="button"
            onClick={() => onClearLayer('media')}
            className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold transition-colors ${
              state.liveState.clearFlags.mediaCleared
                ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-300'
                : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
            }`}
            title="Clear Background Media"
          >
            <ImageOff className="h-3 w-3" />
            Clear Media
          </button>
          <button
            type="button"
            onClick={() => onClearLayer('audio')}
            className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold transition-colors ${
              state.liveState.clearFlags.audioCleared
                ? 'border-purple-500/50 bg-purple-500/15 text-purple-300'
                : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
            }`}
            title="Mute Background Audio"
          >
            <VolumeX className="h-3 w-3" />
            Clear Audio
          </button>
          <button
            type="button"
            onClick={onToggleProps}
            className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold transition-colors ${
              state.liveState.propsVisible
                ? 'border-emerald-500/55 bg-emerald-500/15 text-emerald-300'
                : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
            }`}
            title="Toggle Props Overlay"
          >
            <Tag className="h-3 w-3" />
            Props
          </button>
          <button
            type="button"
            onClick={() => setMsgOpen((prev) => !prev)}
            className={`flex items-center justify-center gap-1 rounded border py-1.5 text-[10px] font-semibold transition-colors ${
              state.liveState.stageMessage
                ? 'border-amber-500/55 bg-amber-500/20 text-amber-300'
                : 'border-studio-border bg-studio-panel text-zinc-200 hover:bg-studio-hover'
            }`}
            title="Push message to Stage Display"
          >
            <MessageSquare className="h-3 w-3" />
            Messages
          </button>
        </div>
      </div>
    </aside>
  )
}
