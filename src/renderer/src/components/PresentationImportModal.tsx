import React, { useEffect, useState } from 'react'
import { Presentation, X, AlertTriangle, CheckCircle2, Loader2, FolderOpen } from 'lucide-react'
import type {
  AppState,
  ImportPresentationParams,
  PresentationEngineInfo,
  PresentationImportProgress,
  ServiceItem,
  ServicePlan
} from '@shared/types'

interface PresentationImportModalProps {
  open: boolean
  activePlan: ServicePlan | null
  activeItem: ServiceItem | null
  initialFilePath?: string | null
  initialTargetMode?: 'new-item' | 'new-section' | 'append-section'
  initialSectionId?: string | null
  onClose: () => void
  onComplete: (nextState: AppState, message: string, type?: 'success' | 'info' | 'error') => void
}

export const PresentationImportModal: React.FC<PresentationImportModalProps> = ({
  open,
  activePlan,
  activeItem,
  initialFilePath = null,
  initialTargetMode,
  initialSectionId = null,
  onClose,
  onComplete
}) => {
  const [engine, setEngine] = useState<PresentationEngineInfo | null>(null)
  const [targetMode, setTargetMode] = useState<'new-item' | 'new-section' | 'append-section'>(
    initialTargetMode ?? (activeItem ? 'new-section' : 'new-item')
  )
  const [targetCategoryId, setTargetCategoryId] = useState<string>(
    activePlan?.categories[0]?.id ?? ''
  )
  const [targetSectionId, setTargetSectionId] = useState<string>(
    initialSectionId ?? activeItem?.groups[0]?.id ?? ''
  )
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState<PresentationImportProgress | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setProgress(null)
    setImporting(false)
    setTargetMode(initialTargetMode ?? (activeItem ? 'new-section' : 'new-item'))
    setTargetCategoryId(activePlan?.categories[0]?.id ?? '')
    setTargetSectionId(initialSectionId ?? activeItem?.groups[0]?.id ?? '')
    void window.presenterAPI.detectPresentationEngine().then(setEngine)
  }, [open, activeItem, activePlan, initialTargetMode, initialSectionId])

  useEffect(() => {
    if (!open) return
    const dispose = window.presenterAPI.onPresentationImportProgress((p) => {
      setProgress(p)
    })
    return dispose
  }, [open])

  if (!open) return null

  const engineLabel = engine?.powerpoint
    ? 'Microsoft PowerPoint COM (Pixel-Perfect)'
    : engine?.libreoffice
      ? 'LibreOffice Headless (fonts may shift)'
      : 'Built-in .pptx Extractor'

  const engineColor = engine?.powerpoint
    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
    : engine?.libreoffice
      ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
      : 'border-amber-500/40 bg-amber-500/10 text-amber-300'

  const startImport = async (): Promise<void> => {
    setError(null)
    setImporting(true)
    const params: ImportPresentationParams = {
      filePath: initialFilePath ?? undefined,
      targetMode,
      targetItemId: activeItem?.id ?? null,
      targetSectionId: targetMode === 'append-section' ? targetSectionId || null : null,
      targetCategoryId: targetMode === 'new-item' ? targetCategoryId || null : null
    }
    const res = await window.presenterAPI.importPresentation(params)
    setImporting(false)
    setProgress(null)
    if (res.canceled) return
    if (!res.ok) {
      setError(res.error || 'Presentation import failed.')
      return
    }
    if (res.state) {
      const usedEngine =
        res.engine === 'powerpoint'
          ? 'Microsoft PowerPoint'
          : res.engine === 'libreoffice'
            ? 'LibreOffice'
            : 'built-in .pptx extractor'
      const warnSuffix = res.warnings && res.warnings.length > 0 ? ` — ${res.warnings[0]}` : ''
      onComplete(
        res.state,
        `Imported ${res.slideCount ?? 0} slide(s) from ${res.deckName ?? 'deck'} using ${usedEngine}${warnSuffix}`,
        res.warnings && res.warnings.length > 0 ? 'info' : 'success'
      )
      onClose()
    }
  }

  const handleCancel = (): void => {
    if (importing) {
      void window.presenterAPI.cancelPresentationImport()
      setImporting(false)
      setProgress(null)
      return
    }
    onClose()
  }

  const pct =
    progress && progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm"
      onClick={() => !importing && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[490px] max-w-[94vw] rounded-lg border border-studio-border bg-[#16161A] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-studio-border bg-[#111114] px-4 py-3">
          <div className="flex items-center gap-2">
            <Presentation className="h-4 w-4 text-indigo-400" />
            <div>
              <h3 className="text-[13px] font-semibold text-white">Import PowerPoint Presentation</h3>
              <p className="text-[10.5px] text-zinc-500">
                Supports .pptx, .ppt, .ppsx, .pps, .pptm, .ppsm, .potx, .pot, .odp (100% offline)
              </p>
            </div>
          </div>
          {!importing && (
            <button type="button" onClick={onClose} className="text-zinc-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="p-4 space-y-3.5 text-[11.5px]">
          <div className="flex items-center justify-between rounded border border-studio-border bg-studio-chrome px-3 py-2">
            <span className="text-zinc-400">Detected Converter</span>
            <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${engineColor}`}>
              {engine?.powerpoint || engine?.libreoffice ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <AlertTriangle className="h-3 w-3" />
              )}
              {engine ? engineLabel : 'Checking…'}
            </span>
          </div>

          {initialFilePath && (
            <div className="rounded border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-[11px] text-indigo-200 truncate">
              File: <strong className="text-white">{initialFilePath.split(/[/\\]/).pop()}</strong>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Destination
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                disabled={importing}
                onClick={() => setTargetMode('new-item')}
                className={`rounded border px-2 py-1.5 text-[10.5px] font-semibold transition-colors ${
                  targetMode === 'new-item'
                    ? 'border-indigo-500 bg-indigo-500/20 text-white'
                    : 'border-studio-border bg-studio-chrome text-zinc-400 hover:text-zinc-200'
                }`}
              >
                New Service Item
              </button>
              <button
                type="button"
                disabled={importing || !activeItem}
                onClick={() => setTargetMode('new-section')}
                className={`rounded border px-2 py-1.5 text-[10.5px] font-semibold transition-colors disabled:opacity-35 ${
                  targetMode === 'new-section'
                    ? 'border-indigo-500 bg-indigo-500/20 text-white'
                    : 'border-studio-border bg-studio-chrome text-zinc-400 hover:text-zinc-200'
                }`}
              >
                New Section
              </button>
              <button
                type="button"
                disabled={importing || !activeItem || activeItem.groups.length === 0}
                onClick={() => setTargetMode('append-section')}
                className={`rounded border px-2 py-1.5 text-[10.5px] font-semibold transition-colors disabled:opacity-35 ${
                  targetMode === 'append-section'
                    ? 'border-indigo-500 bg-indigo-500/20 text-white'
                    : 'border-studio-border bg-studio-chrome text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Append to Section
              </button>
            </div>
          </div>

          {targetMode === 'new-item' && (activePlan?.categories.length ?? 0) > 0 && (
            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Category
              </label>
              <select
                value={targetCategoryId}
                onChange={(e) => setTargetCategoryId(e.target.value)}
                disabled={importing}
                className="w-full rounded border border-studio-border bg-studio-chrome px-2.5 py-1.5 text-[11px] text-white"
              >
                {(activePlan?.categories ?? []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetMode === 'append-section' && activeItem && (
            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Target Section in {activeItem.title}
              </label>
              <select
                value={targetSectionId}
                onChange={(e) => setTargetSectionId(e.target.value)}
                disabled={importing}
                className="w-full rounded border border-studio-border bg-studio-chrome px-2.5 py-1.5 text-[11px] text-white"
              >
                {activeItem.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {importing && (
            <div className="space-y-1.5 rounded border border-studio-border bg-studio-chrome p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="flex items-center gap-1.5 text-zinc-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                  {progress?.stage ?? 'Preparing presentation…'}
                </span>
                {progress && progress.total > 0 && (
                  <span className="text-zinc-400 tabular-nums">
                    {progress.current}/{progress.total}
                  </span>
                )}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all duration-150"
                  style={{ width: `${Math.max(6, pct)}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded border border-red-500/40 bg-red-500/10 p-2.5 text-[11px] text-red-200">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-studio-border bg-[#111114] px-4 py-3">
          <button
            type="button"
            onClick={handleCancel}
            className="rounded border border-studio-border bg-studio-panel px-3 py-1.5 text-[11px] text-zinc-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => void startImport()}
            className="flex items-center gap-1.5 rounded bg-studio-active px-3.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 disabled:opacity-45"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {initialFilePath ? 'Import Presentation' : 'Choose File & Import…'}
          </button>
        </div>
      </div>
    </div>
  )
}
