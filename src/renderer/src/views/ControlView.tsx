import React, { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type {
  AppState,
  ClearTarget,
  MediaAsset,
  OutputKey,
  ServiceItem,
  ServiceItemType,
  ServiceSectionKey,
  StreamBgMode,
  StreamStyle,
  WorkspaceMode
} from '@shared/types'
import { GROUP_COLORS } from '@shared/defaultData'
import { TopBar } from '../components/TopBar'
import { ServiceSidebar } from '../components/ServiceSidebar'
import { SlideCanvas } from '../components/SlideCanvas'
import { PreviewSidebar } from '../components/PreviewSidebar'
import { ScreensModal } from '../components/ScreensModal'

interface ControlViewProps {
  state: AppState
  onStateChange: (next: AppState) => void
}

export const ControlView: React.FC<ControlViewProps> = ({ state, onStateChange }) => {
  const [gridCols, setGridCols] = useState(4)
  const [screensOpen, setScreensOpen] = useState(false)
  const [addItemOpen, setAddItemOpen] = useState(false)
  const [newItemTitle, setNewItemTitle] = useState('')
  const [newItemSection, setNewItemSection] = useState<ServiceSectionKey>('worship')
  const [newItemType, setNewItemType] = useState<ServiceItemType>('song')

  const activePlan =
    state.servicePlans.find((p) => p.id === state.activePlanId) ?? state.servicePlans[0]
  const activeItem =
    activePlan?.items.find((i) => i.id === state.activeItemId) ?? activePlan?.items[0]

  // Live Keyboard Shortcuts (ignored while typing inside inputs/textareas/selects)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null
      const tag = target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return
      }
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        void window.presenterAPI.stepSlide('next').then(onStateChange)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        void window.presenterAPI.stepSlide('prev').then(onStateChange)
      } else if (e.key === 'Escape') {
        if (screensOpen) {
          setScreensOpen(false)
          return
        }
        if (addItemOpen) {
          setAddItemOpen(false)
          return
        }
        e.preventDefault()
        void window.presenterAPI.clearLayer('slide').then(onStateChange)
      } else if (e.key === 'F1') {
        e.preventDefault()
        void window.presenterAPI.clearLayer('all').then(onStateChange)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onStateChange, screensOpen, addItemOpen])

  const handleModeChange = (mode: WorkspaceMode): void => {
    void window.presenterAPI.setActiveMode(mode).then(onStateChange)
  }

  const handleSelectPlan = (planId: string): void => {
    void window.presenterAPI.setActivePlan(planId).then(onStateChange)
  }

  const handleSelectItem = (itemId: string): void => {
    void window.presenterAPI.setActiveItem(itemId).then(onStateChange)
  }

  const handleTriggerMedia = (media: MediaAsset): void => {
    void window.presenterAPI.triggerMediaLayer(media).then(onStateChange)
  }

  const handleTriggerLyric = (itemId: string, slideId: string): void => {
    void window.presenterAPI.triggerLyricSlide(itemId, slideId).then(onStateChange)
  }

  const handleClearLayer = (target: ClearTarget): void => {
    void window.presenterAPI.clearLayer(target).then(onStateChange)
  }

  const handleStepSlide = (dir: 'next' | 'prev'): void => {
    void window.presenterAPI.stepSlide(dir).then(onStateChange)
  }

  const handleToggleOutput = (key: OutputKey, explicitEnabled?: boolean): void => {
    const nextEnabled = explicitEnabled ?? !state.outputs[key].enabled
    void window.presenterAPI.setOutputEnabled(key, nextEnabled).then(onStateChange)
  }

  const handleToggleFreeze = (key: OutputKey): void => {
    void window.presenterAPI.toggleOutputFreeze(key).then(onStateChange)
  }

  const handleAssignDisplay = (key: OutputKey, displayId: number | null): void => {
    void window.presenterAPI.assignOutputDisplay(key, displayId).then(onStateChange)
  }

  const handleToggleAlwaysOnTop = (enabled: boolean): void => {
    void window.presenterAPI.setAlwaysOnTop(enabled).then(onStateChange)
  }

  const handleSetStreamStyle = (style: StreamStyle): void => {
    void window.presenterAPI.setStreamStyle(style).then(onStateChange)
  }

  const handleSetStreamBgMode = (mode: StreamBgMode): void => {
    void window.presenterAPI.setStreamBgMode(mode).then(onStateChange)
  }

  const handleToggleProps = (): void => {
    void window.presenterAPI.toggleProps().then(onStateChange)
  }

  const handleSetStageMessage = (msg: string | null): void => {
    void window.presenterAPI.setStageMessage(msg).then(onStateChange)
  }

  const handleImportMedia = (): void => {
    void window.presenterAPI.importMediaFiles().then((imported) => {
      if (imported.length > 0) {
        void window.presenterAPI.setActiveMode('media').then(onStateChange)
      }
    })
  }

  const handleIdentify = (): void => {
    void window.presenterAPI.identifyDisplays()
  }

  const handleUpdateArrangement = (arrangement: string): void => {
    if (!activePlan || !activeItem) return
    const nextPlans = state.servicePlans.map((p) =>
      p.id !== activePlan.id
        ? p
        : {
            ...p,
            items: p.items.map((i) =>
              i.id !== activeItem.id ? i : { ...i, activeArrangement: arrangement }
            )
          }
    )
    void window.presenterAPI.saveServicePlans(nextPlans).then(onStateChange)
  }

  const handleUpdateSlideLines = (groupId: string, slideId: string, lines: string[]): void => {
    if (!activePlan || !activeItem) return
    const nextPlans = state.servicePlans.map((p) =>
      p.id !== activePlan.id
        ? p
        : {
            ...p,
            items: p.items.map((i) =>
              i.id !== activeItem.id
                ? i
                : {
                    ...i,
                    groups: i.groups.map((g) =>
                      g.id !== groupId
                        ? g
                        : {
                            ...g,
                            slides: g.slides.map((s) =>
                              s.id !== slideId
                                ? s
                                : {
                                    ...s,
                                    lines,
                                    kind: lines.length > 0 ? ('lyric' as const) : ('blank' as const)
                                  }
                            )
                          }
                    )
                  }
            )
          }
    )
    void window.presenterAPI.saveServicePlans(nextPlans).then(onStateChange)
  }

  const handleAddBlankSlide = (groupId: string): void => {
    if (!activePlan || !activeItem) return
    const total = activeItem.groups.reduce((acc, g) => acc + g.slides.length, 0)
    const nextPlans = state.servicePlans.map((p) =>
      p.id !== activePlan.id
        ? p
        : {
            ...p,
            items: p.items.map((i) =>
              i.id !== activeItem.id
                ? i
                : {
                    ...i,
                    groups: i.groups.map((g) =>
                      g.id !== groupId
                        ? g
                        : {
                            ...g,
                            slides: [
                              ...g.slides,
                              {
                                id: `slide-${Date.now()}`,
                                kind: 'lyric' as const,
                                index: total + 1,
                                lines: ['NEW SLIDE LINE 1', 'NEW SLIDE LINE 2']
                              }
                            ]
                          }
                    )
                  }
            )
          }
    )
    void window.presenterAPI.saveServicePlans(nextPlans).then(onStateChange)
  }

  const handleDeleteSlide = (groupId: string, slideId: string): void => {
    if (!activePlan || !activeItem) return
    const nextPlans = state.servicePlans.map((p) =>
      p.id !== activePlan.id
        ? p
        : {
            ...p,
            items: p.items.map((i) =>
              i.id !== activeItem.id
                ? i
                : {
                    ...i,
                    groups: i.groups.map((g) =>
                      g.id !== groupId
                        ? g
                        : { ...g, slides: g.slides.filter((s) => s.id !== slideId) }
                    )
                  }
            )
          }
    )
    void window.presenterAPI.saveServicePlans(nextPlans).then(onStateChange)
  }

  const handleCreateServiceItem = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!activePlan || !newItemTitle.trim()) return
    const id = `item-${Date.now()}`
    const newItem: ServiceItem = {
      id,
      title: newItemTitle.trim(),
      section: newItemSection,
      type: newItemType,
      accentColor:
        newItemType === 'song'
          ? GROUP_COLORS.chorus
          : newItemType === 'scripture'
            ? GROUP_COLORS.verse
            : GROUP_COLORS.intro,
      arrangements: ['Default'],
      activeArrangement: 'Default',
      groups: [
        {
          id: `${id}-g1`,
          label: 'INTRO / MEDIA',
          color: GROUP_COLORS.intro,
          slides: [
            {
              id: `${id}-m1`,
              kind: 'media',
              index: 1,
              lines: [],
              mediaId: state.mediaLibrary[0]?.id,
              label: state.mediaLibrary[0]?.name ?? 'Aurora Spectrum',
              cue: 'BG'
            },
            {
              id: `${id}-s1`,
              kind: 'lyric',
              index: 2,
              lines: [newItemTitle.trim().toUpperCase(), 'PLACEHOLDER LYRIC LINE']
            },
            { id: `${id}-b1`, kind: 'blank', index: 3, lines: [] }
          ]
        }
      ]
    }

    const nextPlans = state.servicePlans.map((p) =>
      p.id !== activePlan.id ? p : { ...p, items: [...p.items, newItem] }
    )
    setNewItemTitle('')
    setAddItemOpen(false)
    void window.presenterAPI.saveServicePlans(nextPlans).then(() => {
      void window.presenterAPI.setActiveItem(id).then(onStateChange)
    })
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-studio-chrome text-white">
      <TopBar
        state={state}
        onModeChange={handleModeChange}
        onOpenScreens={() => setScreensOpen(true)}
        onToggleOutput={(key) => handleToggleOutput(key)}
        onClearLayer={handleClearLayer}
        onStepSlide={handleStepSlide}
        onImportMedia={handleImportMedia}
        onIdentify={handleIdentify}
        onToggleProps={handleToggleProps}
        onAddNewItem={() => setAddItemOpen(true)}
        onZoomChange={(delta) => setGridCols((c) => Math.max(2, Math.min(5, c - delta)))}
        onWindowControl={(action) => window.presenterAPI.windowControl(action)}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <ServiceSidebar
          plans={state.servicePlans}
          activePlanId={state.activePlanId}
          activeItemId={state.activeItemId}
          liveItemId={state.liveState.clearFlags.slideCleared ? null : state.liveState.lyricLayer.itemId}
          onSelectPlan={handleSelectPlan}
          onSelectItem={handleSelectItem}
          onOpenAddItem={() => setAddItemOpen(true)}
        />

        {activeItem && (
          <SlideCanvas
            state={state}
            activeItem={activeItem}
            gridCols={gridCols}
            onGridColsChange={setGridCols}
            onTriggerMedia={handleTriggerMedia}
            onTriggerLyric={handleTriggerLyric}
            onClearSlide={() => handleClearLayer('slide')}
            onUpdateArrangement={handleUpdateArrangement}
            onUpdateSlideLines={handleUpdateSlideLines}
            onAddBlankSlide={handleAddBlankSlide}
            onDeleteSlide={handleDeleteSlide}
            onImportMedia={handleImportMedia}
            onModeChange={handleModeChange}
          />
        )}

        <PreviewSidebar
          state={state}
          onToggleOutput={(key) => handleToggleOutput(key)}
          onToggleFreeze={handleToggleFreeze}
          onClearLayer={handleClearLayer}
          onSetStreamStyle={handleSetStreamStyle}
          onSetStreamBgMode={handleSetStreamBgMode}
          onToggleProps={handleToggleProps}
          onSetStageMessage={handleSetStageMessage}
          onOpenScreens={() => setScreensOpen(true)}
        />
      </div>

      <ScreensModal
        open={screensOpen}
        state={state}
        onClose={() => setScreensOpen(false)}
        onToggleOutput={(key, enabled) => handleToggleOutput(key, enabled)}
        onAssignDisplay={handleAssignDisplay}
        onToggleFreeze={handleToggleFreeze}
        onToggleAlwaysOnTop={handleToggleAlwaysOnTop}
        onIdentify={handleIdentify}
      />

      {addItemOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setAddItemOpen(false)}
        >
          <form
            onSubmit={handleCreateServiceItem}
            onClick={(e) => e.stopPropagation()}
            className="w-[380px] rounded-lg border border-studio-border bg-[#16161A] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-white">Add Service Item</h3>
              <button
                type="button"
                onClick={() => setAddItemOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Title
              </label>
              <input
                type="text"
                autoFocus
                required
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                placeholder="e.g., Closing Song or Benediction"
                className="w-full rounded border border-studio-border bg-studio-chrome px-2.5 py-1.5 text-[12px] text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Section
                </label>
                <select
                  value={newItemSection}
                  onChange={(e) => setNewItemSection(e.target.value as ServiceSectionKey)}
                  className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="pre-service">Pre-Service</option>
                  <option value="worship">Worship Set</option>
                  <option value="message">Message</option>
                  <option value="closing">Closing</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Type
                </label>
                <select
                  value={newItemType}
                  onChange={(e) => setNewItemType(e.target.value as ServiceItemType)}
                  className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="song">Song</option>
                  <option value="announcement">Announcement</option>
                  <option value="scripture">Scripture</option>
                  <option value="sermon">Sermon Slides</option>
                  <option value="media">Media</option>
                  <option value="transition">Transition</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAddItemOpen(false)}
                className="rounded border border-studio-border bg-studio-panel px-3 py-1 text-[11px] text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-studio-active px-3 py-1 text-[11px] font-semibold text-white hover:opacity-90"
              >
                Add Item
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
