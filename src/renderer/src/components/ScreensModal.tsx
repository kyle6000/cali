import React from 'react'
import { Monitor, Radio, Tv, X, Scan, Power, Snowflake, MonitorOff, Eye, EyeOff } from 'lucide-react'
import type { AppState, OutputKey } from '@shared/types'

interface ScreensModalProps {
  open: boolean
  state: AppState
  onClose: () => void
  onToggleOutput: (key: OutputKey, enabled: boolean) => void
  onAssignDisplay: (key: OutputKey, displayId: number | null) => void
  onToggleFreeze: (key: OutputKey) => void
  onSetBlackout: (key: OutputKey | 'all', blackout: boolean) => void
  onSetHidden: (key: OutputKey | 'all', hidden: boolean) => void
  onToggleAlwaysOnTop: (enabled: boolean) => void
  onIdentify: () => void
}

const OUTPUT_META: Array<{
  key: OutputKey
  title: string
  subtitle: string
  icon: React.FC<{ className?: string }>
}> = [
  {
    key: 'main',
    title: 'Audience / Main',
    subtitle: 'Full-screen live house projection feed',
    icon: Monitor
  },
  {
    key: 'stream',
    title: 'Stream / Alt Output',
    subtitle: 'Clean 1280×720 OBS Studio capture window',
    icon: Radio
  },
  {
    key: 'stage',
    title: 'Stage Display',
    subtitle: 'High-contrast confidence monitor with NEXT cue',
    icon: Tv
  }
]

export const ScreensModal: React.FC<ScreensModalProps> = ({
  open,
  state,
  onClose,
  onToggleOutput,
  onAssignDisplay,
  onToggleFreeze,
  onSetBlackout,
  onSetHidden,
  onToggleAlwaysOnTop,
  onIdentify
}) => {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm app-no-drag"
      onClick={onClose}
    >
      <div
        className="w-[620px] max-w-[94vw] rounded-lg border border-studio-border bg-[#16161A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-studio-border bg-[#111114] px-4 py-3">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-indigo-400" />
            <h2 className="text-[13px] font-semibold tracking-wide text-white">
              Screens &amp; Output Configuration
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-zinc-400 hover:bg-studio-panel hover:text-white transition-colors"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="flex items-center justify-between rounded-md border border-studio-border bg-[#1B1B20] px-3 py-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Detected Displays ({state.displays.length})
              </p>
              <p className="text-[11px] text-zinc-500">
                {state.displays.length === 1
                  ? 'Single monitor detected — outputs default to clean resizable Windowed Preview.'
                  : 'Assign external monitors for true fullscreen output with screen-saver Z-order.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onIdentify}
              className="flex shrink-0 items-center gap-1.5 rounded border border-indigo-500/50 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25 transition-colors"
            >
              <Scan className="h-3.5 w-3.5" />
              Identify Displays
            </button>
          </div>

          <div className="space-y-2.5">
            {OUTPUT_META.map(({ key, title, subtitle, icon: Icon }) => {
              const cfg = state.outputs[key]
              return (
                <div
                  key={key}
                  className="rounded-md border border-studio-border bg-studio-panel/70 p-3 flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded border ${
                          cfg.blackout
                            ? 'border-red-500/60 bg-red-500/15 text-red-400'
                            : cfg.enabled
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-400'
                              : 'border-studio-border bg-studio-chrome text-zinc-400'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[12px] font-semibold text-white truncate">
                            {title}
                          </span>
                          {cfg.blackout && (
                            <span className="rounded bg-red-500/20 border border-red-500/40 px-1 py-0.5 text-[8px] font-bold uppercase text-red-300">
                              Black
                            </span>
                          )}
                          {cfg.hidden && (
                            <span className="rounded bg-slate-600/40 border border-slate-500/40 px-1 py-0.5 text-[8px] font-bold uppercase text-slate-300">
                              Hidden
                            </span>
                          )}
                          {cfg.frozen && (
                            <span className="rounded bg-amber-500/20 border border-amber-500/40 px-1 py-0.5 text-[8px] font-bold uppercase text-amber-300">
                              Frozen
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-zinc-500 truncate">{subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSetBlackout(key, !cfg.blackout)}
                        className={`flex items-center gap-1 rounded border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                          cfg.blackout
                            ? 'border-red-500/60 bg-red-600/25 text-red-200'
                            : 'border-studio-border bg-studio-chrome text-zinc-400 hover:text-red-300'
                        }`}
                      >
                        <MonitorOff className="h-3 w-3" />
                        Black
                      </button>
                      <button
                        type="button"
                        disabled={!cfg.enabled}
                        onClick={() => onSetHidden(key, !cfg.hidden)}
                        className={`flex items-center gap-1 rounded border px-2 py-1 text-[10.5px] font-medium transition-colors disabled:opacity-35 ${
                          cfg.hidden
                            ? 'border-slate-400 bg-slate-600/35 text-white'
                            : 'border-studio-border bg-studio-chrome text-zinc-400 hover:text-white'
                        }`}
                      >
                        {cfg.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                        {cfg.hidden ? 'Show' : 'Hide'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFreeze(key)}
                        className={`flex items-center gap-1 rounded border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                          cfg.frozen
                            ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
                            : 'border-studio-border bg-studio-chrome text-zinc-400 hover:text-white'
                        }`}
                        title="Freeze output frame"
                      >
                        <Snowflake className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleOutput(key, !cfg.enabled)}
                        className={`flex items-center gap-1 rounded border px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                          cfg.enabled
                            ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                            : 'border-studio-border bg-studio-chrome text-zinc-300 hover:bg-studio-hover hover:text-white'
                        }`}
                      >
                        <Power className="h-3 w-3" />
                        {cfg.enabled ? 'Open' : 'Closed'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 w-24 shrink-0">
                      Target Display
                    </label>
                    <select
                      value={cfg.displayId === null ? '' : String(cfg.displayId)}
                      onChange={(e) => {
                        const raw = e.target.value
                        onAssignDisplay(key, raw === '' ? null : Number(raw))
                      }}
                      className="flex-1 rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-zinc-200 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="">Windowed Preview (Single Monitor Fallback)</option>
                      {state.displays.map((d) => (
                        <option key={d.id} value={String(d.id)}>
                          {d.label} — {d.resolution}
                          {d.isPrimary ? ' (Primary)' : ' (External Fullscreen)'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex items-center justify-between border-t border-studio-border pt-3">
            <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={state.alwaysOnTop}
                onChange={(e) => onToggleAlwaysOnTop(e.target.checked)}
                className="rounded border-zinc-600 bg-studio-chrome accent-indigo-500"
              />
              Keep fullscreen presentation displays always on top (screen-saver level)
            </label>
            <button
              type="button"
              onClick={onClose}
              className="rounded bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
