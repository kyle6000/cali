import React, { useState } from 'react'
import {
  ExternalLink,
  Snowflake,
  XCircle,
  Eraser,
  ImageOff,
  VolumeX,
  Tag,
  MessageSquare,
  Send,
  X,
  Film,
  Type
} from 'lucide-react'
import type {
  AppState,
  ClearTarget,
  OutputKey,
  StreamBgMode,
  StreamStyle
} from '@shared/types'
import { SlideStage } from './SlideStage'

interface PreviewSidebarProps {
  state: AppState
  onToggleOutput: (key: OutputKey) => void
  onToggleFreeze: (key: OutputKey) => void
  onClearLayer: (target: ClearTarget) => void
  onSetStreamStyle: (style: StreamStyle) => void
  onSetStreamBgMode: (mode: StreamBgMode) => void
  onToggleProps: () => void
  onSetStageMessage: (msg: string | null) => void
  onOpenScreens: () => void
}

export const PreviewSidebar: React.FC<PreviewSidebarProps> = ({
  state,
  onToggleOutput,
  onToggleFreeze,
  onClearLayer,
  onSetStreamStyle,
  onSetStreamBgMode,
  onToggleProps,
  onSetStageMessage,
  onOpenScreens
}) => {
  const [msgOpen, setMsgOpen] = useState(false)
  const [msgDraft, setMsgDraft] = useState(state.liveState.stageMessage ?? '')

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

  const renderPreviewCard = (
    key: OutputKey,
    title: string,
    extraControls?: React.ReactNode
  ): React.ReactNode => {
    const cfg = state.outputs[key]
    const dotClass = cfg.frozen
      ? 'bg-amber-400'
      : cfg.enabled
        ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.8)]'
        : 'bg-zinc-600'

    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-1 px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} />
            <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-300">
              {title}
            </span>
            {cfg.frozen && (
              <span className="rounded bg-amber-500/20 px-1 text-[8px] font-bold uppercase text-amber-300">
                Frozen
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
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
            {key === 'main' && (
              <button
                type="button"
                onClick={() => onClearLayer('all')}
                title="Clear all layers"
                className="rounded p-0.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-400 transition-colors"
              >
                <XCircle className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-[5px] border border-studio-border bg-black shadow-inner">
          <SlideStage
            mode={key}
            liveState={state.liveState}
            showPreviewTransparentGrid={key === 'stream'}
          />
          {cfg.frozen && (
            <div className="pointer-events-none absolute left-1.5 top-1.5 rounded border border-amber-400/50 bg-black/75 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-amber-300">
              Output Frozen
            </div>
          )}
        </div>

        {extraControls}
      </div>
    )
  }

  return (
    <aside className="flex w-[23%] min-w-[260px] max-w-[340px] shrink-0 flex-col border-l border-studio-border bg-studio-sidebar">
      <div className="studio-scroll flex-1 space-y-3 overflow-y-auto p-2.5">
        {/* Preview 1: Audience / Main */}
        {renderPreviewCard('main', 'Audience / Main')}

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
        {/* Active layer status chips */}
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

        {/* Inline Stage Message Input */}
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
