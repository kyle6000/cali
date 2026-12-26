import React, { useEffect, useRef, useState } from 'react'
import { Layers, Settings } from 'lucide-react'
import type { AppState, ClearTarget, OutputKey, WorkspaceMode } from '@shared/types'
import { useClock } from '../hooks/useClock'

interface TopBarProps {
  state: AppState
  onModeChange: (mode: WorkspaceMode) => void
  onOpenScreens: () => void
  onOpenTransitions: () => void
  onToggleOutput: (key: OutputKey) => void
  onClearLayer: (target: ClearTarget) => void
  onStepSlide: (dir: 'next' | 'prev') => void
  onImportMedia: () => void
  onImportImageSlides: () => void
  onImportPresentation: () => void
  onImportBible: () => void
  onExportBackup: () => void
  onImportBackup: () => void
  onResetAllData: () => void
  onIdentify: () => void
  onToggleProps: () => void
  onAddNewItem: () => void
  onZoomChange: (delta: number) => void
  onWindowControl: (action: 'minimize' | 'maximize' | 'close') => void
}

type MenuId = 'File' | 'Edit' | 'View' | 'Screens' | 'Live' | 'Window' | 'Help'

const WORKSPACE_MODES: Array<{ id: WorkspaceMode; label: string }> = [
  { id: 'show', label: 'Show' },
  { id: 'edit', label: 'Edit' },
  { id: 'reflow', label: 'Reflow' },
  { id: 'media', label: 'Media' },
  { id: 'bible', label: 'Bible' }
]

const MENUS: MenuId[] = ['File', 'Edit', 'View', 'Screens', 'Live', 'Window', 'Help']

export const TopBar: React.FC<TopBarProps> = ({
  state,
  onModeChange,
  onOpenScreens,
  onOpenTransitions,
  onToggleOutput,
  onClearLayer,
  onStepSlide,
  onImportMedia,
  onImportImageSlides,
  onImportPresentation,
  onImportBible,
  onExportBackup,
  onImportBackup,
  onResetAllData,
  onIdentify,
  onToggleProps,
  onAddNewItem,
  onZoomChange,
  onWindowControl
}) => {
  const clock = useClock(false)
  const [openMenu, setOpenMenu] = useState<MenuId | null>(null)
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const platform =
    (typeof window !== 'undefined' && window.presenterAPI?.platform) || state.platform || 'win32'
  const isMac = platform === 'darwin'

  useEffect(() => {
    const handleOutside = (e: MouseEvent): void => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null)
      }
    }
    window.addEventListener('mousedown', handleOutside)
    return () => window.removeEventListener('mousedown', handleOutside)
  }, [])

  const runAndClose = (fn: () => void): void => {
    setOpenMenu(null)
    fn()
  }

  const renderMenuItems = (menu: MenuId): React.ReactNode => {
    const itemCls =
      'w-full flex items-center justify-between px-3 py-1.5 text-left text-[11px] text-zinc-200 hover:bg-studio-active hover:text-white transition-colors'
    const hintCls = 'text-[10px] text-zinc-500 ml-5'

    switch (menu) {
      case 'File':
        return (
          <>
            <button type="button" className={itemCls} onClick={() => runAndClose(onAddNewItem)}>
              <span>New Service Item…</span>
              <span className={hintCls}>+</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onImportMedia)}>
              <span>Import Background Media…</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onImportImageSlides)}>
              <span>Import Image Slide(s)…</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onImportPresentation)}>
              <span>Import PowerPoint (.pptx / .ppt)…</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onImportBible)}>
              <span>Import Bible Translation…</span>
            </button>
            <div className="my-1 border-t border-studio-border" />
            <button type="button" className={itemCls} onClick={() => runAndClose(onExportBackup)}>
              <span>Export Backup (JSON)…</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onImportBackup)}>
              <span>Import Backup (JSON)…</span>
            </button>
            <div className="my-1 border-t border-studio-border" />
            <button
              type="button"
              className="w-full flex items-center justify-between px-3 py-1.5 text-left text-[11px] text-red-400 hover:bg-red-600 hover:text-white transition-colors"
              onClick={() => runAndClose(onResetAllData)}
            >
              <span>Reset App Data…</span>
            </button>
            <div className="my-1 border-t border-studio-border" />
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onWindowControl('close'))}
            >
              <span>Quit Presenter Studio</span>
            </button>
          </>
        )
      case 'Edit':
        return (
          <>
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onModeChange('edit'))}
            >
              <span>Edit Active Slide Deck</span>
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onModeChange('reflow'))}
            >
              <span>Reflow Lyrics</span>
            </button>
            <div className="my-1 border-t border-studio-border" />
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onClearLayer('slide'))}
            >
              <span>Clear Lyric Slide</span>
              <span className={hintCls}>Esc</span>
            </button>
          </>
        )
      case 'View':
        return (
          <>
            {WORKSPACE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={itemCls}
                onClick={() => runAndClose(() => onModeChange(m.id))}
              >
                <span>{m.label} Mode</span>
                {state.activeMode === m.id && <span className="text-indigo-400">●</span>}
              </button>
            ))}
            <div className="my-1 border-t border-studio-border" />
            <button type="button" className={itemCls} onClick={() => runAndClose(() => onZoomChange(1))}>
              <span>Zoom In Thumbnails</span>
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onZoomChange(-1))}
            >
              <span>Zoom Out Thumbnails</span>
            </button>
          </>
        )
      case 'Screens':
        return (
          <>
            <button type="button" className={itemCls} onClick={() => runAndClose(onOpenScreens)}>
              <span>Configure Displays…</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onIdentify)}>
              <span>Identify Displays</span>
            </button>
            <div className="my-1 border-t border-studio-border" />
            {(['main', 'stream', 'stage'] as OutputKey[]).map((key) => (
              <button
                key={key}
                type="button"
                className={itemCls}
                onClick={() => runAndClose(() => onToggleOutput(key))}
              >
                <span>
                  {state.outputs[key].enabled ? 'Close' : 'Open'}{' '}
                  {key === 'main' ? 'Audience / Main' : key === 'stream' ? 'Stream / Alt' : 'Stage Display'}
                </span>
                <span className={hintCls}>{state.outputs[key].enabled ? 'ON' : 'OFF'}</span>
              </button>
            ))}
          </>
        )
      case 'Live':
        return (
          <>
            <button type="button" className={itemCls} onClick={() => runAndClose(() => onStepSlide('next'))}>
              <span>Next Slide</span>
              <span className={hintCls}>Space / →</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(() => onStepSlide('prev'))}>
              <span>Previous Slide</span>
              <span className={hintCls}>←</span>
            </button>
            <div className="my-1 border-t border-studio-border" />
            <button type="button" className={itemCls} onClick={() => runAndClose(onOpenTransitions)}>
              <span>Transitions…</span>
            </button>
            <button type="button" className={itemCls} onClick={() => runAndClose(onToggleProps)}>
              <span>{state.liveState.propsVisible ? 'Hide' : 'Show'} Props Overlay</span>
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onClearLayer('all'))}
            >
              <span>Clear All Layers</span>
              <span className={hintCls}>F1</span>
            </button>
          </>
        )
      case 'Window':
        return (
          <>
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onWindowControl('minimize'))}
            >
              <span>Minimize</span>
            </button>
            <button
              type="button"
              className={itemCls}
              onClick={() => runAndClose(() => onWindowControl('maximize'))}
            >
              <span>Toggle Maximize</span>
            </button>
          </>
        )
      case 'Help':
        return (
          <button
            type="button"
            className={itemCls}
            onClick={() => runAndClose(() => setShowShortcutsHelp(true))}
          >
            <span>Keyboard Shortcuts</span>
          </button>
        )
    }
  }

  return (
    <>
      <header
        onDoubleClick={(e) => {
          if ((e.target as HTMLElement).closest('.app-no-drag')) return
          onWindowControl('maximize')
        }}
        style={
          isMac
            ? { paddingLeft: 76, paddingRight: 12 }
            : {
                paddingLeft: 12,
                paddingRight: 'max(142px, calc(100% - env(titlebar-area-width, 100%) - env(titlebar-area-x, 0px) + 8px))'
              }
        }
        className="app-drag flex h-[38px] shrink-0 items-center justify-between border-b border-studio-border bg-studio-chrome text-[11px] z-30"
      >
        {/* Left: Brand + Menu strip (zero fake traffic lights!) */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 text-zinc-200 shrink-0">
            <div className="flex h-4.5 w-4.5 items-center justify-center rounded bg-studio-active/90 p-0.5 text-white">
              <Layers className="h-3 w-3" strokeWidth={2} />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-100">
              PRESENTER STUDIO
            </span>
          </div>

          <div ref={menuRef} className="app-no-drag hidden lg:flex items-center gap-0.5 relative">
            {MENUS.map((menu) => (
              <div key={menu} className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu((prev) => (prev === menu ? null : menu))}
                  className={`rounded px-1.5 py-1 text-[11px] transition-colors ${
                    openMenu === menu
                      ? 'bg-studio-panel text-white'
                      : 'text-zinc-400 hover:bg-studio-panel/70 hover:text-zinc-100'
                  }`}
                >
                  {menu}
                </button>
                {openMenu === menu && (
                  <div className="absolute left-0 top-full mt-1 min-w-[225px] rounded-md border border-studio-border bg-[#19191D] py-1 shadow-xl z-50">
                    {renderMenuItems(menu)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Center: Mode Pills (Show | Edit | Reflow | Media | Bible) */}
        <div className="app-no-drag flex items-center rounded-md border border-studio-border bg-[#0C0C0E] p-0.5 shrink-0">
          {WORKSPACE_MODES.map((m) => {
            const active = state.activeMode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onModeChange(m.id)}
                className={`rounded px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-studio-active text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            )
          })}
        </div>

        {/* Right: Output Status Pills + Clock + Gear */}
        <div className="app-no-drag flex items-center gap-1.5 shrink-0">
          <div className="flex items-center gap-1">
            {(['main', 'stream', 'stage'] as OutputKey[]).map((key) => {
              const cfg = state.outputs[key]
              const label = key === 'main' ? 'Main' : key === 'stream' ? 'Stream' : 'Stage'
              const dotClass = cfg.blackout
                ? 'bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.85)]'
                : cfg.hidden
                  ? 'bg-slate-400'
                  : cfg.frozen
                    ? 'bg-amber-400'
                    : cfg.enabled
                      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.85)]'
                      : 'bg-zinc-600'
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onToggleOutput(key)}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    onOpenScreens()
                  }}
                  title={`${label} (${cfg.blackout ? 'Blacked Out' : cfg.hidden ? 'Hidden' : cfg.frozen ? 'Frozen' : cfg.enabled ? 'Open' : 'Closed'})`}
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide transition-colors ${
                    cfg.blackout
                      ? 'border-red-500/50 bg-red-500/15 text-red-200'
                      : cfg.hidden
                        ? 'border-slate-500/50 bg-slate-500/15 text-slate-300'
                        : cfg.enabled
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                          : 'border-studio-border bg-studio-panel/60 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  {label}
                </button>
              )
            })}
          </div>

          <span className="w-[38px] text-right text-[11px] font-medium text-zinc-300 tabular-nums">
            {clock}
          </span>

          <button
            type="button"
            onClick={onOpenScreens}
            className="rounded p-1 text-zinc-400 hover:bg-studio-panel hover:text-white transition-colors"
            title="Screens & Output Settings"
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      {showShortcutsHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setShowShortcutsHelp(false)}
        >
          <div
            className="w-[400px] rounded-lg border border-studio-border bg-[#16161A] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-[13px] font-semibold text-white mb-3">Live Keyboard Shortcuts</h3>
            <div className="space-y-1.5 text-[11px]">
              {[
                ['Space / →', 'Next non-empty lyric slide'],
                ['←', 'Previous non-empty lyric slide'],
                ['Esc', 'Close overlay / clear active lyric slide'],
                ['F1', 'Clear All layers (media + slide)'],
                ['F2 / F3 / F4', 'Toggle Black Screen (Main / Stream / Stage)'],
                ['Shift + F2', 'Toggle Black Screen (All Outputs)'],
                ['Shift + F6', 'Hide / Show All Output Windows'],
                ['Ctrl+B / Cmd+B', 'Quick Bible Scripture Lookup']
              ].map(([key, desc]) => (
                <div key={key} className="flex items-center justify-between border-b border-studio-border/60 pb-1.5">
                  <span className="text-zinc-300">{desc}</span>
                  <kbd className="rounded border border-studio-border bg-studio-chrome px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowShortcutsHelp(false)}
              className="mt-4 w-full rounded bg-studio-active py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  )
}
