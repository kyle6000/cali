import React from 'react'
import { Upload, X, Sparkles, Film, Trash2, AlertTriangle } from 'lucide-react'
import type { MediaAsset } from '@shared/types'
import { getPresetClassName } from '../utils/media'

interface MediaPickerModalProps {
  open: boolean
  mediaLibrary: MediaAsset[]
  selectedMediaId?: string
  onSelect: (media: MediaAsset) => void
  onImport: () => void
  onDeleteMedia: (mediaId: string) => void
  onClose: () => void
}

export const MediaPickerModal: React.FC<MediaPickerModalProps> = ({
  open,
  mediaLibrary,
  selectedMediaId,
  onSelect,
  onImport,
  onDeleteMedia,
  onClose
}) => {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-[680px] max-w-[94vw] max-h-[82vh] flex flex-col rounded-lg border border-studio-border bg-[#16161A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-studio-border bg-[#111114] px-4 py-3">
          <div>
            <h3 className="text-[13px] font-semibold text-white">Select Background Media</h3>
            <p className="text-[10.5px] text-zinc-500">Built-in loops, imported GIFs, and video files (GIF &amp; Video only).</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onImport}
              className="flex items-center gap-1.5 rounded bg-studio-active px-2.5 py-1 text-[11px] font-semibold text-white hover:opacity-90"
            >
              <Upload className="h-3 w-3" />
              Import Local Media…
            </button>
            <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="studio-scroll flex-1 overflow-y-auto p-4">
          {mediaLibrary.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-zinc-500">
              <Film className="h-8 w-8 mb-2 opacity-50" />
              <p className="text-[12px]">No media available. Import a .gif or video file above.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {mediaLibrary.map((asset) => {
                const isSelected = asset.id === selectedMediaId
                return (
                  <div
                    key={asset.id}
                    onClick={() => onSelect(asset)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') onSelect(asset)
                    }}
                    className={`group relative aspect-video w-full cursor-pointer overflow-hidden rounded border-2 text-left transition-transform hover:brightness-110 ${
                      isSelected ? 'border-indigo-400 ring-1 ring-white/40' : 'border-studio-border hover:border-zinc-500'
                    }`}
                  >
                    {asset.type === 'gradient' && (
                      <div className={`motion-bg-base h-full w-full ${getPresetClassName(asset.preset || asset.src)}`} />
                    )}
                    {asset.type === 'gif' && !asset.missing && (
                      <img src={asset.src} alt={asset.name} className="h-full w-full object-cover" draggable={false} />
                    )}
                    {asset.type === 'video' && !asset.missing && (
                      <video src={asset.src} className="h-full w-full object-cover" muted loop playsInline />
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
                        onDeleteMedia(asset.id)
                      }}
                      title="Delete from library (source file on disk is never deleted)"
                      className="absolute right-1.5 top-1.5 rounded bg-black/75 p-1 text-zinc-400 opacity-0 transition-opacity hover:bg-red-600 hover:text-white group-hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>

                    <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/90 to-transparent px-2 py-1.5">
                      <span className="flex items-center gap-1 truncate text-[10.5px] font-semibold text-white">
                        {asset.type === 'gradient' ? (
                          <Sparkles className="h-2.5 w-2.5 shrink-0 text-cyan-300" />
                        ) : (
                          <Film className="h-2.5 w-2.5 shrink-0 text-amber-300" />
                        )}
                        <span className="truncate">{asset.name}</span>
                      </span>
                      <span className="rounded bg-black/65 px-1 text-[8px] font-bold uppercase text-zinc-300">
                        {asset.type === 'gradient' ? 'LOOP' : asset.type.toUpperCase()}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
