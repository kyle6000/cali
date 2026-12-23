import React, { useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import type { GlobalTransitionConfig } from '@shared/types'
import { DEFAULT_GLOBAL_TRANSITIONS } from '@shared/transitions'
import { TransitionAdjuster } from './TransitionAdjuster'

interface TransitionPopoverProps {
  open: boolean
  config: GlobalTransitionConfig
  onSave: (next: GlobalTransitionConfig) => void
  onClose: () => void
}

export const TransitionPopover: React.FC<TransitionPopoverProps> = ({
  open,
  config,
  onSave,
  onClose
}) => {
  const [tab, setTab] = useState<'slide' | 'media'>('slide')

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-[500px] max-w-[92vw] rounded-lg border border-studio-border bg-[#16161A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-studio-border bg-[#111114] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <h3 className="text-[12px] font-semibold text-white">Global Transitions</h3>
          </div>
          <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-studio-border bg-[#121216] px-3 pt-2 gap-1">
          <button
            type="button"
            onClick={() => setTab('slide')}
            className={`rounded-t px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              tab === 'slide'
                ? 'bg-[#16161A] text-white border border-b-0 border-studio-border'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            Slide / Lyrics
          </button>
          <button
            type="button"
            onClick={() => setTab('media')}
            className={`rounded-t px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              tab === 'media'
                ? 'bg-[#16161A] text-white border border-b-0 border-studio-border'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            Background Media
          </button>
        </div>

        <div className="p-4">
          {tab === 'slide' ? (
            <TransitionAdjuster
              value={config.slide}
              previewKind="slide"
              onChange={(slide) => onSave({ ...config, slide })}
              onReset={() => onSave({ ...config, slide: { ...DEFAULT_GLOBAL_TRANSITIONS.slide } })}
            />
          ) : (
            <TransitionAdjuster
              value={config.media}
              previewKind="media"
              onChange={(media) => onSave({ ...config, media })}
              onReset={() => onSave({ ...config, media: { ...DEFAULT_GLOBAL_TRANSITIONS.media } })}
            />
          )}
          <p className="mt-3 text-[10px] text-zinc-500">
            Changes save automatically to <code className="text-zinc-400">transition-config.json</code>. Emergency Black Screen and Stage Display always cut at 0ms.
          </p>
        </div>
      </div>
    </div>
  )
}
