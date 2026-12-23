import React, { useState } from 'react'
import { Play, RotateCcw } from 'lucide-react'
import type { TransitionConfig, TransitionEasing, TransitionEffect } from '@shared/types'
import {
  TRANSITION_DELAY_MAX,
  TRANSITION_DELAY_MIN,
  TRANSITION_DELAY_STEP,
  TRANSITION_DURATION_MAX,
  TRANSITION_DURATION_MIN,
  TRANSITION_DURATION_STEP,
  TRANSITION_EASINGS,
  TRANSITION_EFFECTS,
  formatTransitionSummary,
  getEasingCss
} from '@shared/transitions'

interface TransitionAdjusterProps {
  value: TransitionConfig
  onChange: (next: TransitionConfig) => void
  onReset?: () => void
  previewKind?: 'slide' | 'media'
  compact?: boolean
}

export const TransitionAdjuster: React.FC<TransitionAdjusterProps> = ({
  value,
  onChange,
  onReset,
  previewKind = 'slide',
  compact = false
}) => {
  const [replayCount, setReplayCount] = useState(0)

  const handlePlayPreview = (): void => {
    setReplayCount((c) => c + 1)
  }

  const animStyle: React.CSSProperties =
    value.effect === 'cut' || value.durationMs <= 0
      ? {}
      : {
          animationName: `tx-in-${value.effect}`,
          animationDuration: `${value.durationMs}ms`,
          animationDelay: `${value.delayMs}ms`,
          animationTimingFunction: getEasingCss(value.easing),
          animationFillMode: 'both'
        }

  return (
    <div className="space-y-2.5 text-[11px]">
      <div className={`grid gap-2.5 ${compact ? 'grid-cols-1' : 'grid-cols-[1fr_180px]'}`}>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                Effect
              </span>
              <select
                value={value.effect}
                onChange={(e) => {
                  onChange({ ...value, effect: e.target.value as TransitionEffect })
                  setReplayCount((c) => c + 1)
                }}
                className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
              >
                {TRANSITION_EFFECTS.map((ef) => (
                  <option key={ef.id} value={ef.id}>
                    {ef.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                Easing
              </span>
              <select
                value={value.easing}
                onChange={(e) => {
                  onChange({ ...value, easing: e.target.value as TransitionEasing })
                  setReplayCount((c) => c + 1)
                }}
                className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
              >
                {TRANSITION_EASINGS.map((ez) => (
                  <option key={ez.id} value={ez.id}>
                    {ez.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                  Duration
                </span>
                <span className="text-[10px] font-semibold text-indigo-300 tabular-nums">
                  {value.durationMs}ms
                </span>
              </div>
              <input
                type="range"
                min={TRANSITION_DURATION_MIN}
                max={TRANSITION_DURATION_MAX}
                step={TRANSITION_DURATION_STEP}
                value={value.durationMs}
                onChange={(e) =>
                  onChange({ ...value, durationMs: Number(e.target.value) })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[9.5px] font-semibold uppercase tracking-wider text-zinc-400">
                  Delay
                </span>
                <span className="text-[10px] font-semibold text-zinc-300 tabular-nums">
                  {value.delayMs}ms
                </span>
              </div>
              <input
                type="range"
                min={TRANSITION_DELAY_MIN}
                max={TRANSITION_DELAY_MAX}
                step={TRANSITION_DELAY_STEP}
                value={value.delayMs}
                onChange={(e) =>
                  onChange({ ...value, delayMs: Number(e.target.value) })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Live 16:9 Replay Preview */}
        <div className="flex flex-col gap-1.5">
          <div className="relative aspect-video w-full overflow-hidden rounded border border-studio-border bg-black">
            {previewKind === 'media' ? (
              <>
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 to-zinc-950" />
                <div
                  key={`media-prev-${replayCount}`}
                  className="absolute inset-0 bg-preset-indigo-horizon motion-bg-base"
                  style={replayCount > 0 ? animStyle : undefined}
                />
              </>
            ) : (
              <>
                <div className="absolute inset-0 bg-preset-aurora-spectrum opacity-45" />
                <div
                  key={`slide-prev-${replayCount}`}
                  className="absolute inset-0 flex items-center justify-center px-2 text-center"
                  style={replayCount > 0 ? animStyle : undefined}
                >
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-white drop-shadow">
                    {formatTransitionSummary(value)}
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePlayPreview}
              className="flex flex-1 items-center justify-center gap-1 rounded bg-studio-active py-1 text-[10px] font-semibold text-white hover:opacity-90"
            >
              <Play className="h-2.5 w-2.5" />
              Play Preview
            </button>
            {onReset && (
              <button
                type="button"
                onClick={onReset}
                title="Reset to default"
                className="flex items-center justify-center rounded border border-studio-border bg-studio-panel p-1 text-zinc-400 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
