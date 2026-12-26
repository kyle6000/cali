import React, { useCallback, useEffect, useState } from 'react'
import { X, AlertTriangle, CheckCircle2, Info, Upload } from 'lucide-react'
import type {
  AppState,
  BackupPreviewSummary,
  ClearTarget,
  GlobalTransitionConfig,
  MediaAsset,
  OutputKey,
  ServiceItem,
  ServiceItemType,
  ServicePlan,
  Slide,
  SlideBackgroundConfig,
  SlideImageData,
  SlideTextStyle,
  StreamBgMode,
  StreamStyle,
  TransitionConfig,
  VideoAudioState,
  WorkspaceMode
} from '@shared/types'
import { DEFAULT_SLIDE_STYLE } from '@shared/types'
import { ITEM_ACCENT_COLORS, resolveSlideBackgroundLayer } from '@shared/defaultData'
import { TopBar } from '../components/TopBar'
import { ServiceSidebar } from '../components/ServiceSidebar'
import { SlideCanvas } from '../components/SlideCanvas'
import { PreviewSidebar } from '../components/PreviewSidebar'
import { ScreensModal } from '../components/ScreensModal'
import { TransitionPopover } from '../components/TransitionPopover'
import { MediaPickerModal } from '../components/MediaPickerModal'
import { QuickBibleModal, type QuickBibleTarget } from '../components/QuickBibleModal'
import { AutoSlidesModal } from '../components/AutoSlidesModal'
import { PresentationImportModal } from '../components/PresentationImportModal'
import { NextMediaPreloader } from '../components/SlideStage'

interface ControlViewProps {
  state: AppState
  onStateChange: (next: AppState) => void
}

interface ToastState {
  message: string
  type: 'success' | 'error' | 'info'
}

export const ControlView: React.FC<ControlViewProps> = ({ state, onStateChange }) => {
  const [gridCols, setGridCols] = useState(4)
  const [screensOpen, setScreensOpen] = useState(false)
  const [transitionsOpen, setTransitionsOpen] = useState(false)
  const [quickBibleOpen, setQuickBibleOpen] = useState(false)
  const [quickBibleTarget, setQuickBibleTarget] = useState<QuickBibleTarget | null>(null)
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false)

  // Add / Edit Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [editingItemId, setEditingItemId] = useState<string | null>(null)
  const [itemTitle, setItemTitle] = useState('')
  const [itemCategoryId, setItemCategoryId] = useState('')
  const [itemType, setItemType] = useState<ServiceItemType>('song')
  const [itemColor, setItemColor] = useState<string>(ITEM_ACCENT_COLORS[1].hex)
  const [openInEditAfterCreate, setOpenInEditAfterCreate] = useState(true)

  // Media Picker Modal
  const [mediaPickerTarget, setMediaPickerTarget] = useState<{
    purpose: 'cue' | 'slide-bg' | 'section-bg'
    groupId: string
    slideId?: string
    currentMediaId?: string
  } | null>(null)

  // Auto-Slides & PowerPoint Import Modals
  const [autoSlidesOpen, setAutoSlidesOpen] = useState(false)
  const [autoSlidesInitialText, setAutoSlidesInitialText] = useState('')
  const [pptImportState, setPptImportState] = useState<{
    open: boolean
    targetMode?: 'new-item' | 'new-section' | 'append-section'
    targetSectionId?: string | null
    filePath?: string | null
  }>({ open: false })
  const [hoveredShowSlide, setHoveredShowSlide] = useState<Slide | null>(null)

  // Backup Import Modal
  const [backupPreview, setBackupPreview] = useState<{
    filePath: string
    summary: BackupPreviewSummary
  } | null>(null)
  const [backupMode, setBackupMode] = useState<'merge' | 'replace'>('replace')
  const [backupIncludeDisplay, setBackupIncludeDisplay] = useState(false)

  // Toast notifications
  const [toast, setToast] = useState<ToastState | null>(null)
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const activePlan =
    state.servicePlans.find((p) => p.id === state.activePlanId) ?? state.servicePlans[0] ?? null
  const activeItem =
    activePlan?.items.find((i) => i.id === state.activeItemId) ?? activePlan?.items[0] ?? null

  // Live Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent): void => {
      // Ctrl+B / Cmd+B opens Quick Bible Lookup from anywhere
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setQuickBibleTarget(null)
        setQuickBibleOpen((v) => !v)
        return
      }

      if (e.key === 'Escape') {
        if (quickBibleOpen) { setQuickBibleOpen(false); return }
        if (autoSlidesOpen) { setAutoSlidesOpen(false); return }
        if (pptImportState.open) { return }
        if (mediaPickerTarget) { setMediaPickerTarget(null); return }
        if (transitionsOpen) { setTransitionsOpen(false); return }
        if (screensOpen) { setScreensOpen(false); return }
        if (itemModalOpen) { setItemModalOpen(false); return }
        if (backupPreview) { setBackupPreview(null); return }
        if (resetConfirmOpen) { setResetConfirmOpen(false); return }
      }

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
        e.preventDefault()
        void window.presenterAPI.clearLayer('slide').then(onStateChange)
      } else if (e.key === 'F1') {
        e.preventDefault()
        void window.presenterAPI.clearLayer('all').then(onStateChange)
      } else if (e.key === 'F2' && e.shiftKey) {
        e.preventDefault()
        const anyBlack = state.outputs.main.blackout || state.outputs.stream.blackout || state.outputs.stage.blackout
        void window.presenterAPI.setOutputBlackout('all', !anyBlack).then(onStateChange)
      } else if (e.key === 'F2') {
        e.preventDefault()
        void window.presenterAPI.setOutputBlackout('main', !state.outputs.main.blackout).then(onStateChange)
      } else if (e.key === 'F3') {
        e.preventDefault()
        void window.presenterAPI.setOutputBlackout('stream', !state.outputs.stream.blackout).then(onStateChange)
      } else if (e.key === 'F4') {
        e.preventDefault()
        void window.presenterAPI.setOutputBlackout('stage', !state.outputs.stage.blackout).then(onStateChange)
      } else if (e.key === 'F6' && e.shiftKey) {
        e.preventDefault()
        const anyHidden = state.outputs.main.hidden || state.outputs.stream.hidden || state.outputs.stage.hidden
        void window.presenterAPI.setOutputHidden('all', !anyHidden).then(onStateChange)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    onStateChange,
    state.outputs,
    quickBibleOpen,
    autoSlidesOpen,
    pptImportState.open,
    mediaPickerTarget,
    transitionsOpen,
    screensOpen,
    itemModalOpen,
    backupPreview,
    resetConfirmOpen
  ])

  const savePlans = (nextPlans: ServicePlan[]): void => {
    void window.presenterAPI.saveServicePlans(nextPlans).then(onStateChange)
  }

  const reindexSlides = (item: ServiceItem): ServiceItem => {
    let idx = 1
    return {
      ...item,
      groups: item.groups.map((g) => ({
        ...g,
        slides: g.slides.map((s) => ({ ...s, index: idx++ }))
      }))
    }
  }

  // --- Backup & Reset Handlers ---
  const handleExportBackup = async (): Promise<void> => {
    const res = await window.presenterAPI.exportBackup()
    if (res.canceled) return
    if (res.ok && res.counts) {
      showToast(
        `Exported backup (${res.counts.plans} plans, ${res.counts.items} items, ${res.counts.media} media)`,
        'success'
      )
    } else {
      showToast(res.error || 'Backup export failed.', 'error')
    }
  }

  const handleStartBackupImport = async (): Promise<void> => {
    const res = await window.presenterAPI.previewBackupImport()
    if (res.canceled) return
    if (res.ok && res.filePath && res.summary) {
      setBackupMode(state.servicePlans.length === 0 ? 'replace' : 'merge')
      setBackupIncludeDisplay(false)
      setBackupPreview({ filePath: res.filePath, summary: res.summary })
    } else {
      showToast(res.error || 'Invalid backup file.', 'error')
    }
  }

  const handleConfirmBackupImport = async (): Promise<void> => {
    if (!backupPreview) return
    const res = await window.presenterAPI.applyBackupImport({
      filePath: backupPreview.filePath,
      mode: backupMode,
      includeDisplayConfig: backupIncludeDisplay
    })
    setBackupPreview(null)
    if (res.ok && res.state && res.summary) {
      onStateChange(res.state)
      showToast(
        `Imported ${res.summary.plansImported} plan(s) & ${res.summary.itemsImported} item(s) (${res.summary.mode})`,
        'success'
      )
    } else {
      showToast(res.error || 'Backup import failed.', 'error')
    }
  }

  const handleConfirmResetAll = async (): Promise<void> => {
    setResetConfirmOpen(false)
    const fresh = await window.presenterAPI.resetAllData()
    onStateChange(fresh)
    showToast('App data wiped to fresh state.', 'info')
  }

  // --- Media Handlers ---
  const handleImportMedia = async (): Promise<void> => {
    const res = await window.presenterAPI.importMediaFiles()
    if (res.canceled) return
    if (res.imported.length > 0) {
      const fresh = await window.presenterAPI.getInitialState()
      onStateChange(fresh)
      showToast(`Imported ${res.imported.length} media file(s).`, 'success')
      if (!mediaPickerTarget) {
        void window.presenterAPI.setActiveMode('media').then(onStateChange)
      }
    }
    if (res.rejectedFiles.length > 0) {
      showToast(
        `Rejected non-GIF/video file(s): ${res.rejectedFiles.slice(0, 3).join(', ')}`,
        'error'
      )
    }
  }

  const handleDeleteMedia = async (mediaId: string): Promise<void> => {
    const res = await window.presenterAPI.deleteMedia(mediaId)
    onStateChange(res.state)
    showToast(
      res.unlinkedCount > 0
        ? `Removed media & unlinked ${res.unlinkedCount} cue(s).`
        : 'Removed media from library.',
      'info'
    )
  }

  const handleTranscodeMedia = async (mediaId: string): Promise<void> => {
    showToast('Converting video to .webm (VP9 + Opus audio)…', 'info')
    const res = await window.presenterAPI.transcodeMedia(mediaId)
    if (res.ok && res.state) {
      onStateChange(res.state)
      showToast('Video converted to playable .webm with sound!', 'success')
    } else {
      showToast(res.error || 'Video conversion failed.', 'error')
    }
  }

  const handleImportBible = async (): Promise<void> => {
    const res = await window.presenterAPI.bibleImportTranslation()
    if (res.canceled) return
    if (res.ok && res.translation) {
      const fresh = await window.presenterAPI.getInitialState()
      onStateChange(fresh)
      showToast(
        `Imported ${res.translation.abbreviation} (${res.translation.verseCount.toLocaleString()} verses)`,
        'success'
      )
    } else {
      showToast(res.error || 'Failed to import Bible file.', 'error')
    }
  }

  // --- Plan / Category / Item CRUD ---
  const handleCreatePlan = (name: string): void => {
    const id = `plan-${Date.now()}`
    const newPlan: ServicePlan = {
      id,
      name,
      dateLabel: name,
      categories: [],
      items: []
    }
    void window.presenterAPI.saveServicePlans([...state.servicePlans, newPlan]).then(() => {
      void window.presenterAPI.setActivePlan(id).then(onStateChange)
    })
  }

  const handleRenamePlan = (planId: string, name: string): void => {
    savePlans(
      state.servicePlans.map((p) => (p.id === planId ? { ...p, name, dateLabel: name } : p))
    )
  }

  const handleDeletePlan = (planId: string): void => {
    savePlans(state.servicePlans.filter((p) => p.id !== planId))
  }

  const handleAddCategory = (name: string): void => {
    if (!activePlan) return
    const nextOrder = activePlan.categories.length
    const catId = `cat-${Date.now()}`
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id
          ? p
          : { ...p, categories: [...p.categories, { id: catId, name, order: nextOrder }] }
      )
    )
  }

  const handleRenameCategory = (categoryId: string, name: string): void => {
    if (!activePlan) return
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id
          ? p
          : {
              ...p,
              categories: p.categories.map((c) => (c.id === categoryId ? { ...c, name } : c))
            }
      )
    )
  }

  const handleReorderCategory = (categoryId: string, direction: 'up' | 'down'): void => {
    if (!activePlan) return
    const sorted = [...activePlan.categories].sort((a, b) => a.order - b.order)
    const idx = sorted.findIndex((c) => c.id === categoryId)
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (idx === -1 || swapIdx < 0 || swapIdx >= sorted.length) return
    const tmp = sorted[idx]
    sorted[idx] = sorted[swapIdx]
    sorted[swapIdx] = tmp
    const reordered = sorted.map((c, i) => ({ ...c, order: i }))
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id ? p : { ...p, categories: reordered }
      )
    )
  }

  const handleDeleteCategory = (categoryId: string): void => {
    if (!activePlan) return
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id
          ? p
          : {
              ...p,
              categories: p.categories.filter((c) => c.id !== categoryId),
              items: p.items.filter((i) => i.section !== categoryId)
            }
      )
    )
  }

  const openAddItemModal = (categoryId?: string): void => {
    setEditingItemId(null)
    setItemTitle('')
    setItemCategoryId(categoryId ?? activePlan?.categories[0]?.id ?? '')
    setItemType('song')
    setItemColor(ITEM_ACCENT_COLORS[1].hex)
    setOpenInEditAfterCreate(true)
    setItemModalOpen(true)
  }

  const openEditItemModal = (item: ServiceItem): void => {
    setEditingItemId(item.id)
    setItemTitle(item.title)
    setItemCategoryId(item.section)
    setItemType(item.type)
    setItemColor(item.accentColor)
    setItemModalOpen(true)
  }

  const handleSaveItemModal = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!itemTitle.trim()) return

    let plans = structuredClone(state.servicePlans)
    let plan = plans.find((p) => p.id === state.activePlanId) ?? plans[0] ?? null
    if (!plan) {
      plan = {
        id: `plan-${Date.now()}`,
        name: 'Service Plan',
        dateLabel: 'Service Plan',
        categories: [{ id: 'cat-general', name: 'General', order: 0 }],
        items: []
      }
      plans = [plan]
    }

    let targetCatId = itemCategoryId
    if (!targetCatId || !plan.categories.some((c) => c.id === targetCatId)) {
      if (plan.categories.length === 0) {
        const newCatId = `cat-${Date.now()}`
        plan.categories.push({ id: newCatId, name: 'General', order: 0 })
        targetCatId = newCatId
      } else {
        targetCatId = plan.categories[0].id
      }
    }

    if (editingItemId) {
      plan.items = plan.items.map((i) =>
        i.id !== editingItemId
          ? i
          : { ...i, title: itemTitle.trim(), section: targetCatId, type: itemType, accentColor: itemColor }
      )
      setItemModalOpen(false)
      savePlans(plans)
      return
    }

    const newId = `item-${Date.now()}`
    const newItem: ServiceItem = {
      id: newId,
      title: itemTitle.trim(),
      section: targetCatId,
      type: itemType,
      accentColor: itemColor,
      arrangements: ['Default'],
      activeArrangement: 'Default',
      groups: [
        {
          id: `${newId}-g1`,
          label: itemType === 'scripture' ? 'SCRIPTURE' : 'VERSE 1',
          color: itemColor,
          slides: [
            {
              id: `${newId}-s1`,
              kind: 'lyric',
              index: 1,
              lines: [],
              style: { ...DEFAULT_SLIDE_STYLE }
            }
          ]
        }
      ]
    }
    plan.items.push(newItem)
    setItemModalOpen(false)
    const targetPlanId = plan.id
    void window.presenterAPI.saveServicePlans(plans).then(() => {
      void window.presenterAPI.setActivePlan(targetPlanId).then(() => {
        void window.presenterAPI.setActiveItem(newId).then((next) => {
          onStateChange(next)
          if (openInEditAfterCreate) {
            void window.presenterAPI.setActiveMode('edit').then(onStateChange)
          }
        })
      })
    })
  }

  const handleRenameItem = (itemId: string, title: string): void => {
    if (!activePlan) return
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id
          ? p
          : { ...p, items: p.items.map((i) => (i.id === itemId ? { ...i, title } : i)) }
      )
    )
  }

  const handleDuplicateItem = (itemId: string): void => {
    if (!activePlan) return
    const idx = activePlan.items.findIndex((i) => i.id === itemId)
    if (idx === -1) return
    const src = activePlan.items[idx]
    const cloneId = `item-${Date.now()}`
    const clone: ServiceItem = {
      ...structuredClone(src),
      id: cloneId,
      title: `${src.title} (Copy)`,
      groups: src.groups.map((g, gi) => ({
        ...structuredClone(g),
        id: `${cloneId}-g${gi}`,
        slides: g.slides.map((s, si) => ({ ...structuredClone(s), id: `${cloneId}-s${gi}-${si}` }))
      }))
    }
    const nextItems = [...activePlan.items]
    nextItems.splice(idx + 1, 0, clone)
    savePlans(
      state.servicePlans.map((p) => (p.id !== activePlan.id ? p : { ...p, items: nextItems }))
    )
  }

  const handleReorderItem = (itemId: string, direction: 'up' | 'down'): void => {
    if (!activePlan) return
    const target = activePlan.items.find((i) => i.id === itemId)
    if (!target) return
    const sameCatIndices = activePlan.items
      .map((i, idx) => (i.section === target.section ? idx : -1))
      .filter((idx) => idx !== -1)
    const pos = sameCatIndices.indexOf(activePlan.items.findIndex((i) => i.id === itemId))
    const swapPos = direction === 'up' ? pos - 1 : pos + 1
    if (pos === -1 || swapPos < 0 || swapPos >= sameCatIndices.length) return
    const itemsCopy = [...activePlan.items]
    const a = sameCatIndices[pos]
    const b = sameCatIndices[swapPos]
    const tmp = itemsCopy[a]
    itemsCopy[a] = itemsCopy[b]
    itemsCopy[b] = tmp
    savePlans(
      state.servicePlans.map((p) => (p.id !== activePlan.id ? p : { ...p, items: itemsCopy }))
    )
  }

  const handleDeleteItem = (itemId: string): void => {
    if (!activePlan) return
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id ? p : { ...p, items: p.items.filter((i) => i.id !== itemId) }
      )
    )
  }

  // --- Slide & Section Edit Handlers ---
  const mutateActiveItem = (fn: (item: ServiceItem) => ServiceItem): void => {
    if (!activePlan || !activeItem) return
    savePlans(
      state.servicePlans.map((p) =>
        p.id !== activePlan.id
          ? p
          : { ...p, items: p.items.map((i) => (i.id !== activeItem.id ? i : reindexSlides(fn(i)))) }
      )
    )
  }

  const handleUpdateSlideLines = (groupId: string, slideId: string, lines: string[]): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: g.slides.map((s) =>
                s.id !== slideId ? s : { ...s, lines, kind: lines.length > 0 ? 'lyric' : 'blank' }
              )
            }
      )
    }))
  }

  const handleUpdateSlideStyle = (groupId: string, slideId: string, style: SlideTextStyle): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : { ...g, slides: g.slides.map((s) => (s.id !== slideId ? s : { ...s, style })) }
      )
    }))
  }

  const handleApplyStyleToGroup = (groupId: string, style: SlideTextStyle): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : { ...g, slides: g.slides.map((s) => (s.kind === 'media' ? s : { ...s, style: { ...style } })) }
      )
    }))
    showToast('Applied style to section.', 'success')
  }

  const handleApplyStyleToAll = (style: SlideTextStyle): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) => ({
        ...g,
        slides: g.slides.map((s) => (s.kind === 'media' ? s : { ...s, style: { ...style } }))
      }))
    }))
    showToast('Applied style to all slides in item.', 'success')
  }

  const handleUpdateSlideTransition = (
    groupId: string,
    slideId: string,
    transition: TransitionConfig | undefined
  ): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : { ...g, slides: g.slides.map((s) => (s.id !== slideId ? s : { ...s, transition })) }
      )
    }))
  }

  const handleApplyTransitionToGroup = (groupId: string, transition: TransitionConfig | undefined): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: g.slides.map((s) =>
                s.kind === 'media' ? s : { ...s, transition: transition ? { ...transition } : undefined }
              )
            }
      )
    }))
    showToast('Applied transition to section.', 'success')
  }

  const handleApplyTransitionToAll = (transition: TransitionConfig | undefined): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) => ({
        ...g,
        slides: g.slides.map((s) =>
          s.kind === 'media' ? s : { ...s, transition: transition ? { ...transition } : undefined }
        )
      }))
    }))
    showToast('Applied transition to all slides in item.', 'success')
  }

  const handleAddBlankSlide = (groupId: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: [
                ...g.slides,
                { id: `slide-${Date.now()}`, kind: 'lyric', index: 0, lines: [], style: { ...DEFAULT_SLIDE_STYLE } }
              ]
            }
      )
    }))
  }

  const handleDeleteSlide = (groupId: string, slideId: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId ? g : { ...g, slides: g.slides.filter((s) => s.id !== slideId) }
      )
    }))
  }

  const handleRemoveMediaFromSlide = (groupId: string, slideId: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: g.slides.map((s) =>
                s.id !== slideId ? s : { ...s, mediaId: undefined, label: 'Unassigned Media' }
              )
            }
      )
    }))
  }

  const handleMediaPicked = (media: MediaAsset): void => {
    if (!mediaPickerTarget) return
    const { purpose, groupId, slideId } = mediaPickerTarget
    setMediaPickerTarget(null)

    if (purpose === 'slide-bg' && slideId) {
      mutateActiveItem((item) => ({
        ...item,
        groups: item.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                slides: g.slides.map((s) =>
                  s.id !== slideId
                    ? s
                    : {
                        ...s,
                        background: {
                          action: 'set',
                          mediaId: media.id,
                          dimOpacity: s.background?.dimOpacity ?? 25,
                          instantSwitch: s.background?.instantSwitch ?? false
                        }
                      }
                )
              }
        )
      }))
      showToast(`Attached "${media.name}" to slide.`, 'success')
      return
    }

    if (purpose === 'section-bg') {
      mutateActiveItem((item) => ({
        ...item,
        groups: item.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                slides: g.slides.map((s) =>
                  s.kind === 'media'
                    ? s
                    : {
                        ...s,
                        background: {
                          action: 'set',
                          mediaId: media.id,
                          dimOpacity: s.background?.dimOpacity ?? 25,
                          instantSwitch: s.background?.instantSwitch ?? false
                        }
                      }
                )
              }
        )
      }))
      showToast(`Applied "${media.name}" to section.`, 'success')
      return
    }

    if (slideId) {
      mutateActiveItem((item) => ({
        ...item,
        groups: item.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                slides: g.slides.map((s) =>
                  s.id !== slideId ? s : { ...s, mediaId: media.id, label: media.name }
                )
              }
        )
      }))
    } else {
      mutateActiveItem((item) => ({
        ...item,
        groups: item.groups.map((g) =>
          g.id !== groupId
            ? g
            : {
                ...g,
                slides: [
                  { id: `media-${Date.now()}`, kind: 'media', index: 1, lines: [], mediaId: media.id, label: media.name, cue: 'BG' },
                  ...g.slides
                ]
              }
        )
      }))
    }
  }

  const handleUpdateSlideBackground = (
    groupId: string,
    slideId: string,
    bg: SlideBackgroundConfig | undefined
  ): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: g.slides.map((s) => (s.id !== slideId ? s : { ...s, background: bg }))
            }
      )
    }))
  }

  const handleApplyBackgroundToSection = (
    groupId: string,
    bg: SlideBackgroundConfig | undefined
  ): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: g.slides.map((s) =>
                s.kind === 'media' ? s : { ...s, background: bg ? { ...bg } : undefined }
              )
            }
      )
    }))
    showToast('Applied background to all slides in section.', 'success')
  }

  const handleUpdateSlideImageData = (
    groupId: string,
    slideId: string,
    patch: Partial<SlideImageData>
  ): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) =>
        g.id !== groupId
          ? g
          : {
              ...g,
              slides: g.slides.map((s) =>
                s.id !== slideId || !s.imageData
                  ? s
                  : { ...s, imageData: { ...s.imageData, ...patch } }
              )
            }
      )
    }))
  }

  const handleReplaceSlideImage = async (groupId: string, slideId: string): Promise<void> => {
    if (!activeItem) return
    const res = await window.presenterAPI.replaceSlideImage({
      itemId: activeItem.id,
      sectionId: groupId,
      slideId
    })
    if (res.canceled) return
    if (res.ok && res.state) {
      onStateChange(res.state)
      showToast('Replaced slide image.', 'success')
    } else {
      showToast(res.error || 'Failed to replace image.', 'error')
    }
  }

  const handleMoveSlide = (groupId: string, slideId: string, direction: 'up' | 'down'): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) => {
        if (g.id !== groupId) return g
        const idx = g.slides.findIndex((s) => s.id === slideId)
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1
        if (idx === -1 || swapIdx < 0 || swapIdx >= g.slides.length) return g
        const next = [...g.slides]
        const tmp = next[idx]
        next[idx] = next[swapIdx]
        next[swapIdx] = tmp
        return { ...g, slides: next }
      })
    }))
  }

  const handleDuplicateSlide = (groupId: string, slideId: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) => {
        if (g.id !== groupId) return g
        const idx = g.slides.findIndex((s) => s.id === slideId)
        if (idx === -1) return g
        const clone: Slide = {
          ...structuredClone(g.slides[idx]),
          id: `slide-${Date.now()}-${Math.floor(Math.random() * 1000)}`
        }
        const next = [...g.slides]
        next.splice(idx + 1, 0, clone)
        return { ...g, slides: next }
      })
    }))
  }

  const handleImportImageSlides = async (
    targetGroupId?: string,
    filePaths?: string[]
  ): Promise<void> => {
    const res = await window.presenterAPI.importSlideImages(filePaths ? { filePaths } : undefined)
    if (res.canceled) return
    if (res.assets.length > 0) {
      const newSlides: Slide[] = res.assets.map((asset, i) => ({
        id: `img-${Date.now()}-${i}-${asset.assetId.slice(0, 4)}`,
        kind: 'image',
        index: 0,
        lines: [],
        imageData: asset,
        style: { ...DEFAULT_SLIDE_STYLE }
      }))

      if (!activePlan || !activeItem) {
        const workingPlans = structuredClone(state.servicePlans)
        let plan = workingPlans.find((p) => p.id === state.activePlanId) ?? workingPlans[0] ?? null
        if (!plan) {
          plan = {
            id: `plan-${Date.now()}`,
            name: 'Service Plan',
            dateLabel: 'Service Plan',
            categories: [{ id: 'cat-general', name: 'General', order: 0 }],
            items: []
          }
          workingPlans.push(plan)
        }
        const catId = plan.categories[0]?.id ?? `cat-${Date.now()}`
        if (!plan.categories.some((c) => c.id === catId)) {
          plan.categories.push({ id: catId, name: 'General', order: 0 })
        }
        const itemId = `item-${Date.now()}`
        const item: ServiceItem = reindexSlides({
          id: itemId,
          title: 'Images',
          section: catId,
          type: 'custom',
          accentColor: ITEM_ACCENT_COLORS[0].hex,
          arrangements: ['Default'],
          activeArrangement: 'Default',
          groups: [{ id: `${itemId}-g1`, label: 'IMAGES', color: ITEM_ACCENT_COLORS[0].hex, slides: newSlides }]
        })
        plan.items.push(item)
        void window.presenterAPI.saveServicePlans(workingPlans).then(() => {
          void window.presenterAPI.setActivePlan(plan!.id).then(() => {
            void window.presenterAPI.setActiveItem(itemId).then((next) => {
              onStateChange(next)
              void window.presenterAPI.setActiveMode('edit').then(onStateChange)
            })
          })
        })
      } else {
        mutateActiveItem((item) => {
          const groupExists = targetGroupId && item.groups.some((g) => g.id === targetGroupId)
          if (groupExists) {
            return {
              ...item,
              groups: item.groups.map((g) =>
                g.id !== targetGroupId ? g : { ...g, slides: [...g.slides, ...newSlides] }
              )
            }
          }
          const imagesGroup = item.groups.find((g) => g.label.toUpperCase() === 'IMAGES')
          if (imagesGroup) {
            return {
              ...item,
              groups: item.groups.map((g) =>
                g.id !== imagesGroup.id ? g : { ...g, slides: [...g.slides, ...newSlides] }
              )
            }
          }
          return {
            ...item,
            groups: [
              ...item.groups,
              {
                id: `grp-${Date.now()}`,
                label: 'IMAGES',
                color: ITEM_ACCENT_COLORS[0].hex,
                slides: newSlides
              }
            ]
          }
        })
      }
      showToast(`Added ${res.assets.length} image slide(s).`, 'success')
    }
    if (res.rejectedFiles.length > 0) {
      showToast(`Rejected file(s): ${res.rejectedFiles.slice(0, 3).join(', ')}`, 'error')
    }
    if (res.warnings.length > 0) {
      showToast(res.warnings[0], 'info')
    }
  }

  const handleAutoSlidesCommit = (
    nextPlans: ServicePlan[],
    options: { newItemId?: string; newPlanId?: string; toastMessage: string }
  ): void => {
    void window.presenterAPI.saveServicePlans(nextPlans).then((savedState) => {
      if (options.newPlanId && options.newPlanId !== savedState.activePlanId) {
        void window.presenterAPI.setActivePlan(options.newPlanId).then(() => {
          if (options.newItemId) {
            void window.presenterAPI.setActiveItem(options.newItemId).then((next) => {
              onStateChange(next)
              void window.presenterAPI.setActiveMode('edit').then(onStateChange)
            })
          }
        })
      } else if (options.newItemId && options.newItemId !== savedState.activeItemId) {
        void window.presenterAPI.setActiveItem(options.newItemId).then((next) => {
          onStateChange(next)
          void window.presenterAPI.setActiveMode('edit').then(onStateChange)
        })
      } else {
        onStateChange(savedState)
      }
      showToast(options.toastMessage, 'success')
    })
  }

  const handleAddSection = (label: string, color: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: [
        ...item.groups,
        {
          id: `grp-${Date.now()}`,
          label,
          color,
          slides: [
            { id: `slide-${Date.now()}`, kind: 'lyric', index: 0, lines: [], style: { ...DEFAULT_SLIDE_STYLE } }
          ]
        }
      ]
    }))
  }

  const handleRenameSection = (groupId: string, label: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) => (g.id !== groupId ? g : { ...g, label }))
    }))
  }

  const handleChangeSectionColor = (groupId: string, color: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.map((g) => (g.id !== groupId ? g : { ...g, color }))
    }))
  }

  const handleReorderSection = (groupId: string, direction: 'up' | 'down'): void => {
    mutateActiveItem((item) => {
      const idx = item.groups.findIndex((g) => g.id === groupId)
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1
      if (idx === -1 || swapIdx < 0 || swapIdx >= item.groups.length) return item
      const next = [...item.groups]
      const tmp = next[idx]
      next[idx] = next[swapIdx]
      next[swapIdx] = tmp
      return { ...item, groups: next }
    })
  }

  const handleDeleteSection = (groupId: string): void => {
    mutateActiveItem((item) => ({
      ...item,
      groups: item.groups.filter((g) => g.id !== groupId)
    }))
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-studio-chrome text-white">
      <TopBar
        state={state}
        onModeChange={(mode: WorkspaceMode) => void window.presenterAPI.setActiveMode(mode).then(onStateChange)}
        onOpenScreens={() => setScreensOpen(true)}
        onOpenTransitions={() => setTransitionsOpen(true)}
        onToggleOutput={(key: OutputKey) =>
          void window.presenterAPI.setOutputEnabled(key, !state.outputs[key].enabled).then(onStateChange)
        }
        onClearLayer={(target: ClearTarget) => void window.presenterAPI.clearLayer(target).then(onStateChange)}
        onStepSlide={(dir) => void window.presenterAPI.stepSlide(dir).then(onStateChange)}
        onImportMedia={() => void handleImportMedia()}
        onImportImageSlides={() => void handleImportImageSlides()}
        onImportPresentation={() => setPptImportState({ open: true, targetMode: activeItem ? 'new-section' : 'new-item' })}
        onImportBible={() => void handleImportBible()}
        onExportBackup={() => void handleExportBackup()}
        onImportBackup={() => void handleStartBackupImport()}
        onResetAllData={() => setResetConfirmOpen(true)}
        onIdentify={() => void window.presenterAPI.identifyDisplays()}
        onToggleProps={() => void window.presenterAPI.toggleProps().then(onStateChange)}
        onAddNewItem={() => openAddItemModal()}
        onZoomChange={(delta) => setGridCols((c) => Math.max(2, Math.min(5, c - delta)))}
        onWindowControl={(action) => window.presenterAPI.windowControl(action)}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <ServiceSidebar
          plans={state.servicePlans}
          activePlanId={state.activePlanId}
          activeItemId={state.activeItemId}
          liveItemId={state.liveState.clearFlags.slideCleared ? null : state.liveState.lyricLayer.itemId}
          onSelectPlan={(planId) => void window.presenterAPI.setActivePlan(planId).then(onStateChange)}
          onSelectItem={(itemId) => void window.presenterAPI.setActiveItem(itemId).then(onStateChange)}
          onOpenAddItem={(catId) => openAddItemModal(catId)}
          onOpenEditItem={(item) => openEditItemModal(item)}
          onCreatePlan={handleCreatePlan}
          onRenamePlan={handleRenamePlan}
          onDeletePlan={handleDeletePlan}
          onImportBackup={() => void handleStartBackupImport()}
          onAddCategory={handleAddCategory}
          onRenameCategory={handleRenameCategory}
          onReorderCategory={handleReorderCategory}
          onDeleteCategory={handleDeleteCategory}
          onRenameItem={handleRenameItem}
          onDuplicateItem={handleDuplicateItem}
          onReorderItem={handleReorderItem}
          onDeleteItem={handleDeleteItem}
        />

        <SlideCanvas
          state={state}
          activeItem={activeItem}
          gridCols={gridCols}
          onGridColsChange={setGridCols}
          onStateChange={onStateChange}
          onTriggerMedia={(media: MediaAsset) => void window.presenterAPI.triggerMediaLayer(media).then(onStateChange)}
          onTriggerLyric={(itemId, slideId) => void window.presenterAPI.triggerLyricSlide(itemId, slideId).then(onStateChange)}
          onClearSlide={() => void window.presenterAPI.clearLayer('slide').then(onStateChange)}
          onUpdateArrangement={(arr) => {
            if (!activePlan || !activeItem) return
            savePlans(
              state.servicePlans.map((p) =>
                p.id !== activePlan.id
                  ? p
                  : { ...p, items: p.items.map((i) => (i.id !== activeItem.id ? i : { ...i, activeArrangement: arr })) }
              )
            )
          }}
          onUpdateSlideLines={handleUpdateSlideLines}
          onUpdateSlideStyle={handleUpdateSlideStyle}
          onApplyStyleToGroup={handleApplyStyleToGroup}
          onApplyStyleToAll={handleApplyStyleToAll}
          onUpdateSlideTransition={handleUpdateSlideTransition}
          onApplyTransitionToGroup={handleApplyTransitionToGroup}
          onApplyTransitionToAll={handleApplyTransitionToAll}
          onAddBlankSlide={handleAddBlankSlide}
          onAddMediaSlide={(groupId) => setMediaPickerTarget({ purpose: 'cue', groupId })}
          onChangeMediaSlide={(groupId, slideId, currentMediaId) =>
            setMediaPickerTarget({ purpose: 'cue', groupId, slideId, currentMediaId })
          }
          onRemoveMediaFromSlide={handleRemoveMediaFromSlide}
          onAttachSlideBackground={(groupId, slideId, currentMediaId) =>
            setMediaPickerTarget({ purpose: 'slide-bg', groupId, slideId, currentMediaId })
          }
          onAttachSectionBackground={(groupId) =>
            setMediaPickerTarget({ purpose: 'section-bg', groupId })
          }
          onUpdateSlideBackground={handleUpdateSlideBackground}
          onApplyBackgroundToSection={handleApplyBackgroundToSection}
          onUpdateSlideImageData={handleUpdateSlideImageData}
          onReplaceSlideImage={(groupId, slideId) => void handleReplaceSlideImage(groupId, slideId)}
          onMoveSlide={handleMoveSlide}
          onDuplicateSlide={handleDuplicateSlide}
          onImportImageSlides={(groupId, filePaths) => void handleImportImageSlides(groupId, filePaths)}
          onOpenPresentationImport={(targetMode, targetSectionId, filePath) =>
            setPptImportState({
              open: true,
              targetMode: targetMode ?? (activeItem ? 'new-section' : 'new-item'),
              targetSectionId: targetSectionId ?? null,
              filePath: filePath ?? null
            })
          }
          onOpenAutoSlides={(initialText = '') => {
            setAutoSlidesInitialText(initialText)
            setAutoSlidesOpen(true)
          }}
          onHoverShowSlide={setHoveredShowSlide}
          onDeleteSlide={handleDeleteSlide}
          onAddSection={handleAddSection}
          onRenameSection={handleRenameSection}
          onChangeSectionColor={handleChangeSectionColor}
          onReorderSection={handleReorderSection}
          onDeleteSection={handleDeleteSection}
          onImportMedia={() => void handleImportMedia()}
          onDeleteMedia={(id) => void handleDeleteMedia(id)}
          onToggleMediaAudioMuted={(id, audioMuted) =>
            void window.presenterAPI.setMediaAudioMuted(id, audioMuted).then(onStateChange)
          }
          onTranscodeMedia={(id) => void handleTranscodeMedia(id)}
          onRestorePresets={() => void window.presenterAPI.restoreDefaultPresets().then(onStateChange)}
          onOpenTransitions={() => setTransitionsOpen(true)}
          onOpenQuickBible={(target) => {
            setQuickBibleTarget(target)
            setQuickBibleOpen(true)
          }}
          onOpenAddItem={() => openAddItemModal()}
          onModeChange={(mode) => void window.presenterAPI.setActiveMode(mode).then(onStateChange)}
          onToast={showToast}
        />

        <PreviewSidebar
          state={state}
          onToggleOutput={(key) =>
            void window.presenterAPI.setOutputEnabled(key, !state.outputs[key].enabled).then(onStateChange)
          }
          onToggleFreeze={(key) => void window.presenterAPI.toggleOutputFreeze(key).then(onStateChange)}
          onSetBlackout={(key, blackout) =>
            void window.presenterAPI.setOutputBlackout(key, blackout).then(onStateChange)
          }
          onSetHidden={(key, hidden) =>
            void window.presenterAPI.setOutputHidden(key, hidden).then(onStateChange)
          }
          onClearLayer={(target) => void window.presenterAPI.clearLayer(target).then(onStateChange)}
          onStepNext={() => void window.presenterAPI.stepSlide('next').then(onStateChange)}
          onSetStreamStyle={(style: StreamStyle) => void window.presenterAPI.setStreamStyle(style).then(onStateChange)}
          onSetStreamBgMode={(mode: StreamBgMode) => void window.presenterAPI.setStreamBgMode(mode).then(onStateChange)}
          onToggleProps={() => void window.presenterAPI.toggleProps().then(onStateChange)}
          onSetStageMessage={(msg) => void window.presenterAPI.setStageMessage(msg).then(onStateChange)}
          onSetVideoAudio={(partial: Partial<VideoAudioState>) =>
            void window.presenterAPI.setVideoAudio(partial).then(onStateChange)
          }
          onTranscodeMedia={(id) => void handleTranscodeMedia(id)}
          onOpenScreens={() => setScreensOpen(true)}
        />
      </div>

      {/* Screens Modal */}
      <ScreensModal
        open={screensOpen}
        state={state}
        onClose={() => setScreensOpen(false)}
        onToggleOutput={(key, enabled) => void window.presenterAPI.setOutputEnabled(key, enabled).then(onStateChange)}
        onAssignDisplay={(key, displayId) => void window.presenterAPI.assignOutputDisplay(key, displayId).then(onStateChange)}
        onToggleFreeze={(key) => void window.presenterAPI.toggleOutputFreeze(key).then(onStateChange)}
        onSetBlackout={(key, blackout) => void window.presenterAPI.setOutputBlackout(key, blackout).then(onStateChange)}
        onSetHidden={(key, hidden) => void window.presenterAPI.setOutputHidden(key, hidden).then(onStateChange)}
        onToggleAlwaysOnTop={(enabled) => void window.presenterAPI.setAlwaysOnTop(enabled).then(onStateChange)}
        onIdentify={() => void window.presenterAPI.identifyDisplays()}
      />

      {/* Global Transitions Popover */}
      <TransitionPopover
        open={transitionsOpen}
        config={state.liveState.transitionConfig}
        onSave={(cfg: GlobalTransitionConfig) =>
          void window.presenterAPI.saveTransitionConfig(cfg).then(onStateChange)
        }
        onClose={() => setTransitionsOpen(false)}
      />

      {/* Media Picker Modal */}
      <MediaPickerModal
        open={Boolean(mediaPickerTarget)}
        mediaLibrary={state.mediaLibrary}
        selectedMediaId={mediaPickerTarget?.currentMediaId}
        onSelect={handleMediaPicked}
        onImport={() => void handleImportMedia()}
        onDeleteMedia={(id) => void handleDeleteMedia(id)}
        onClose={() => setMediaPickerTarget(null)}
      />

      {/* Quick Bible Lookup Overlay (Ctrl+B / Cmd+B) */}
      <QuickBibleModal
        open={quickBibleOpen}
        state={state}
        target={quickBibleTarget}
        onStateChange={onStateChange}
        onToast={showToast}
        onClose={() => setQuickBibleOpen(false)}
      />

      {/* Auto-Slides Modal (Full Lyrics + Auto Background Media) */}
      <AutoSlidesModal
        open={autoSlidesOpen}
        state={state}
        activePlan={activePlan}
        activeItem={activeItem}
        initialText={autoSlidesInitialText}
        onClose={() => setAutoSlidesOpen(false)}
        onImportMedia={() => void handleImportMedia()}
        onDeleteMedia={(id) => void handleDeleteMedia(id)}
        onCommit={handleAutoSlidesCommit}
      />

      {/* PowerPoint Presentation Import Modal */}
      <PresentationImportModal
        open={pptImportState.open}
        activePlan={activePlan}
        activeItem={activeItem}
        initialFilePath={pptImportState.filePath}
        initialTargetMode={pptImportState.targetMode}
        initialSectionId={pptImportState.targetSectionId}
        onClose={() => setPptImportState({ open: false })}
        onComplete={(nextState, message, type) => {
          onStateChange(nextState)
          showToast(message, type ?? 'success')
          void window.presenterAPI.setActiveMode('edit').then(onStateChange)
        }}
      />

      {/* Zero-Delay Preloader for immediate next slide + debounced Show hover */}
      <NextMediaPreloader
        nextBackgroundLayer={state.liveState.nextSlidePreview?.backgroundLayer}
        nextImageData={state.liveState.nextSlidePreview?.imageData}
        hoveredBackgroundLayer={
          hoveredShowSlide
            ? resolveSlideBackgroundLayer(hoveredShowSlide, state.mediaLibrary, null).layer
            : null
        }
        hoveredImageData={hoveredShowSlide?.kind === 'image' ? hoveredShowSlide.imageData ?? null : null}
      />

      {/* Add / Edit Service Item Modal */}
      {itemModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setItemModalOpen(false)}
        >
          <form
            onSubmit={handleSaveItemModal}
            onClick={(e) => e.stopPropagation()}
            className="w-[400px] rounded-lg border border-studio-border bg-[#16161A] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-white">
                {editingItemId ? 'Edit Service Item Details' : 'Add Service Item'}
              </h3>
              <button type="button" onClick={() => setItemModalOpen(false)} className="text-zinc-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Title</label>
              <input
                type="text"
                autoFocus
                required
                value={itemTitle}
                onChange={(e) => setItemTitle(e.target.value)}
                placeholder="e.g., Opening Song or Announcements"
                className="w-full rounded border border-studio-border bg-studio-chrome px-2.5 py-1.5 text-[12px] text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Category</label>
                <select
                  value={itemCategoryId}
                  onChange={(e) => setItemCategoryId(e.target.value)}
                  className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] text-white"
                >
                  {(activePlan?.categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  {(activePlan?.categories.length ?? 0) === 0 && <option value="">General</option>}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Type</label>
                <select
                  value={itemType}
                  onChange={(e) => setItemType(e.target.value as ServiceItemType)}
                  className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1.5 text-[11px] text-white"
                >
                  <option value="song">Song</option>
                  <option value="announcement">Announcements</option>
                  <option value="countdown">Countdown</option>
                  <option value="transition">Transition</option>
                  <option value="sermon">Sermon Slides</option>
                  <option value="scripture">Scripture Reading</option>
                  <option value="offering">Offering</option>
                  <option value="media">Media / Video</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Accent Dot Color</label>
              <div className="flex items-center gap-2">
                {ITEM_ACCENT_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    onClick={() => setItemColor(c.hex)}
                    className={`h-5 w-5 rounded-full border-2 ${itemColor === c.hex ? 'border-white scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
            {!editingItemId && (
              <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={openInEditAfterCreate}
                  onChange={(e) => setOpenInEditAfterCreate(e.target.checked)}
                  className="accent-indigo-500"
                />
                Open in Edit mode after creating
              </label>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="rounded border border-studio-border bg-studio-panel px-3 py-1 text-[11px] text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-studio-active px-3 py-1 text-[11px] font-semibold text-white hover:opacity-90"
              >
                {editingItemId ? 'Save Changes' : 'Add Item'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Import Backup Summary Modal */}
      {backupPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setBackupPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[440px] max-w-[94vw] rounded-lg border border-studio-border bg-[#16161A] p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-white">Import Backup (JSON)</h3>
              <button type="button" onClick={() => setBackupPreview(null)} className="text-zinc-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded border border-studio-border bg-studio-chrome p-3 text-[11px] space-y-1">
              <div className="text-zinc-400">
                Exported: <span className="text-white">{new Date(backupPreview.summary.exportedAt).toLocaleString()}</span>
              </div>
              <div className="grid grid-cols-2 gap-1 pt-1 text-zinc-300">
                <span>Plans: <strong>{backupPreview.summary.planCount}</strong></span>
                <span>Categories: <strong>{backupPreview.summary.categoryCount}</strong></span>
                <span>Items: <strong>{backupPreview.summary.itemCount}</strong></span>
                <span>Media Entries: <strong>{backupPreview.summary.mediaCount}</strong></span>
              </div>
            </div>

            {(backupPreview.summary.missingMediaCount > 0 ||
              (backupPreview.summary.missingSlideAssetCount ?? 0) > 0) && (
              <div className="flex items-start gap-2 rounded border border-amber-500/40 bg-amber-500/10 p-2.5 text-[10.5px] text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  {backupPreview.summary.missingMediaCount > 0 &&
                    `${backupPreview.summary.missingMediaCount} local media file path(s) were not found on this PC. `}
                  {(backupPreview.summary.missingSlideAssetCount ?? 0) > 0 &&
                    `${backupPreview.summary.missingSlideAssetCount} slide image asset(s) were not found locally. `}
                  Slides will import with a &ldquo;Missing file&rdquo; badge so you can relink them later.
                </span>
              </div>
            )}

            <div className="space-y-1.5 text-[11px]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="backup-mode"
                  checked={backupMode === 'merge'}
                  onChange={() => setBackupMode('merge')}
                  className="accent-indigo-500"
                />
                <span><strong>Merge with existing</strong> — keeps current data and appends backup</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="backup-mode"
                  checked={backupMode === 'replace'}
                  onChange={() => setBackupMode('replace')}
                  className="accent-indigo-500"
                />
                <span><strong>Replace all data</strong> — replaces plans, media, and settings</span>
              </label>
            </div>

            {backupPreview.summary.includesDisplayConfig && backupMode === 'replace' && (
              <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={backupIncludeDisplay}
                  onChange={(e) => setBackupIncludeDisplay(e.target.checked)}
                  className="accent-indigo-500"
                />
                Restore display assignments
              </label>
            )}

            <p className="text-[10px] text-zinc-500">
              Note: Custom imported Bible translation files are stored separately in <code className="text-zinc-400">userData/bibles/</code>.
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBackupPreview(null)}
                className="rounded border border-studio-border bg-studio-panel px-3 py-1 text-[11px] text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmBackupImport()}
                className="flex items-center gap-1 rounded bg-studio-active px-3 py-1 text-[11px] font-semibold text-white hover:opacity-90"
              >
                <Upload className="h-3 w-3" />
                Import Backup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Factory Reset Confirmation Modal */}
      {resetConfirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={() => setResetConfirmOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-[420px] rounded-lg border border-red-500/40 bg-[#16161A] p-4 shadow-2xl space-y-3"
          >
            <h3 className="text-[13px] font-semibold text-red-400">Reset All App Data?</h3>
            <p className="text-[11.5px] text-zinc-300 leading-relaxed">
              This permanently clears all service plans, categories, items, media library links, transition presets, Bible preferences/imported translations, and display configs back to a fresh empty install.
            </p>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleExportBackup()}
                className="rounded border border-indigo-500/50 bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-500/25"
              >
                Export Backup First
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setResetConfirmOpen(false)}
                  className="rounded border border-studio-border bg-studio-panel px-3 py-1 text-[11px] text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmResetAll()}
                  className="rounded bg-red-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-red-500"
                >
                  Reset Everything
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Status Toast */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-[60] flex items-center gap-2 rounded-md border px-3 py-2 text-[11.5px] font-medium shadow-xl ${
            toast.type === 'success'
              ? 'border-emerald-500/50 bg-[#122019] text-emerald-200'
              : toast.type === 'error'
                ? 'border-red-500/50 bg-[#221214] text-red-200'
                : 'border-indigo-500/50 bg-[#151624] text-indigo-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          ) : toast.type === 'error' ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Info className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
