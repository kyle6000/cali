import React, { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Music,
  Megaphone,
  Timer,
  Film,
  BookOpen,
  FileText,
  Sparkles,
  HeartHandshake,
  MoreHorizontal,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Pencil,
  Upload,
  FolderPlus
} from 'lucide-react'
import type { ServiceCategory, ServiceItem, ServicePlan } from '@shared/types'
import { CATEGORY_PRESETS } from '@shared/defaultData'

interface ServiceSidebarProps {
  plans: ServicePlan[]
  activePlanId: string | null
  activeItemId: string | null
  liveItemId: string | null
  onSelectPlan: (planId: string) => void
  onSelectItem: (itemId: string) => void
  onOpenAddItem: (categoryId?: string) => void
  onOpenEditItem: (item: ServiceItem) => void
  onCreatePlan: (name: string) => void
  onRenamePlan: (planId: string, name: string) => void
  onDeletePlan: (planId: string) => void
  onImportBackup: () => void
  onAddCategory: (name: string) => void
  onRenameCategory: (categoryId: string, name: string) => void
  onReorderCategory: (categoryId: string, direction: 'up' | 'down') => void
  onDeleteCategory: (categoryId: string) => void
  onRenameItem: (itemId: string, title: string) => void
  onDuplicateItem: (itemId: string) => void
  onReorderItem: (itemId: string, direction: 'up' | 'down') => void
  onDeleteItem: (itemId: string) => void
}

function renderItemIcon(item: ServiceItem): React.ReactNode {
  const cls = 'h-3 w-3 shrink-0 opacity-80'
  switch (item.type) {
    case 'song':
      return <Music className={cls} strokeWidth={1.75} />
    case 'announcement':
      return <Megaphone className={cls} strokeWidth={1.75} />
    case 'countdown':
      return <Timer className={cls} strokeWidth={1.75} />
    case 'media':
      return <Film className={cls} strokeWidth={1.75} />
    case 'scripture':
      return <BookOpen className={cls} strokeWidth={1.75} />
    case 'offering':
      return <HeartHandshake className={cls} strokeWidth={1.75} />
    case 'transition':
      return <Sparkles className={cls} strokeWidth={1.75} />
    default:
      return <FileText className={cls} strokeWidth={1.75} />
  }
}

export const ServiceSidebar: React.FC<ServiceSidebarProps> = ({
  plans,
  activePlanId,
  activeItemId,
  liveItemId,
  onSelectPlan,
  onSelectItem,
  onOpenAddItem,
  onOpenEditItem,
  onCreatePlan,
  onRenamePlan,
  onDeletePlan,
  onImportBackup,
  onAddCategory,
  onRenameCategory,
  onReorderCategory,
  onDeleteCategory,
  onRenameItem,
  onDuplicateItem,
  onReorderItem,
  onDeleteItem
}) => {
  const activePlan = plans.find((p) => p.id === activePlanId) ?? plans[0] ?? null
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [planMenuOpen, setPlanMenuOpen] = useState(false)
  const [editingPlanName, setEditingPlanName] = useState<string | null>(null)
  const [creatingPlan, setCreatingPlan] = useState(false)
  const [newPlanName, setNewPlanName] = useState('')
  const [addingCategory, setAddingCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  const [openCatMenuId, setOpenCatMenuId] = useState<string | null>(null)
  const [renamingCatId, setRenamingCatId] = useState<string | null>(null)
  const [renameCatDraft, setRenameCatDraft] = useState('')
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null)

  const [openItemMenuId, setOpenItemMenuId] = useState<string | null>(null)
  const [renamingItemId, setRenamingItemId] = useState<string | null>(null)
  const [renameItemDraft, setRenameItemDraft] = useState('')
  const [confirmDeleteItemId, setConfirmDeleteItemId] = useState<string | null>(null)

  const toggleCategory = (id: string): void => {
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const handleCreatePlanSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    const trimmed = newPlanName.trim()
    if (!trimmed) return
    onCreatePlan(trimmed)
    setNewPlanName('')
    setCreatingPlan(false)
  }

  const handleAddCategorySubmit = (e?: React.FormEvent, preset?: string): void => {
    e?.preventDefault()
    const name = (preset ?? newCategoryName).trim()
    if (!name) return
    onAddCategory(name)
    setNewCategoryName('')
    setAddingCategory(false)
  }

  const categories: ServiceCategory[] = activePlan
    ? [...activePlan.categories].sort((a, b) => a.order - b.order)
    : []

  // Empty State: Zero service plans
  if (plans.length === 0) {
    return (
      <aside className="flex w-[19%] min-w-[210px] max-w-[270px] shrink-0 flex-col border-r border-studio-border bg-studio-sidebar">
        <div className="flex h-[36px] shrink-0 items-center justify-between border-b border-studio-border px-2.5">
          <span className="text-[11px] font-semibold text-zinc-400">Service Plans</span>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center p-4 text-center space-y-3">
          <div className="space-y-1">
            <p className="text-[12px] font-semibold text-zinc-200">No service plans yet</p>
            <p className="text-[10.5px] text-zinc-500">
              Create your first plan or restore a saved JSON backup.
            </p>
          </div>

          {creatingPlan ? (
            <form onSubmit={handleCreatePlanSubmit} className="w-full space-y-1.5">
              <input
                type="text"
                autoFocus
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                placeholder="e.g., Sunday Service"
                className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
              />
              <div className="flex gap-1">
                <button
                  type="submit"
                  className="flex-1 rounded bg-studio-active py-1 text-[10.5px] font-semibold text-white"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setCreatingPlan(false)}
                  className="rounded border border-studio-border bg-studio-panel px-2 py-1 text-[10.5px] text-zinc-400"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="w-full space-y-1.5">
              <button
                type="button"
                onClick={() => setCreatingPlan(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded bg-studio-active py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" />
                New Service Plan
              </button>
              <button
                type="button"
                onClick={onImportBackup}
                className="flex w-full items-center justify-center gap-1.5 rounded border border-studio-border bg-studio-panel py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-studio-hover hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Backup (JSON)
              </button>
            </div>
          )}
        </div>

        <div className="flex h-[26px] shrink-0 items-center justify-between border-t border-studio-border px-2.5 text-[10px] text-zinc-500 tabular-nums">
          <span>0 items</span>
        </div>
      </aside>
    )
  }

  return (
    <aside
      className="flex w-[19%] min-w-[210px] max-w-[270px] shrink-0 flex-col border-r border-studio-border bg-studio-sidebar"
      onClick={() => {
        setOpenCatMenuId(null)
        setOpenItemMenuId(null)
        setPlanMenuOpen(false)
      }}
    >
      {/* Plan Header Selector */}
      <div className="relative flex h-[36px] shrink-0 items-center justify-between gap-1 border-b border-studio-border px-2">
        {editingPlanName !== null && activePlan ? (
          <form
            className="flex flex-1 gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              if (editingPlanName.trim()) {
                onRenamePlan(activePlan.id, editingPlanName.trim())
              }
              setEditingPlanName(null)
            }}
          >
            <input
              type="text"
              autoFocus
              value={editingPlanName}
              onChange={(e) => setEditingPlanName(e.target.value)}
              onBlur={() => {
                if (editingPlanName.trim()) onRenamePlan(activePlan.id, editingPlanName.trim())
                setEditingPlanName(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditingPlanName(null)
              }}
              className="w-full rounded border border-indigo-500 bg-studio-chrome px-2 py-0.5 text-[11px] text-white focus:outline-none"
            />
          </form>
        ) : (
          <div className="relative flex-1 min-w-0">
            <select
              value={activePlan?.id ?? ''}
              onChange={(e) => {
                if (e.target.value === '__new_plan__') {
                  setCreatingPlan(true)
                  return
                }
                onSelectPlan(e.target.value)
              }}
              className="w-full appearance-none truncate rounded border border-studio-border bg-studio-panel px-2 py-1 pr-5 text-[11px] font-semibold text-zinc-100 focus:border-indigo-500 focus:outline-none cursor-pointer"
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
              <option value="__new_plan__">+ New Service Plan…</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-400" />
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setPlanMenuOpen((v) => !v)
          }}
          title="Plan actions"
          className="flex h-[26px] w-[24px] shrink-0 items-center justify-center rounded border border-studio-border bg-studio-panel text-zinc-400 hover:bg-studio-hover hover:text-white"
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onOpenAddItem()}
          title="Add service item"
          className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded border border-studio-border bg-studio-panel text-zinc-300 hover:bg-studio-hover hover:text-white transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>

        {planMenuOpen && activePlan && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-2 top-[35px] z-40 w-[160px] rounded border border-studio-border bg-[#19191D] py-1 shadow-xl text-[11px]"
          >
            <button
              type="button"
              onClick={() => {
                setPlanMenuOpen(false)
                setCreatingPlan(true)
              }}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-zinc-200 hover:bg-studio-active hover:text-white"
            >
              <Plus className="h-3 w-3" />
              New Plan
            </button>
            <button
              type="button"
              onClick={() => {
                setPlanMenuOpen(false)
                setEditingPlanName(activePlan.name)
              }}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-zinc-200 hover:bg-studio-active hover:text-white"
            >
              <Pencil className="h-3 w-3" />
              Rename Plan
            </button>
            <button
              type="button"
              onClick={() => {
                setPlanMenuOpen(false)
                if (confirm(`Delete service plan "${activePlan.name}" and all its items?`)) {
                  onDeletePlan(activePlan.id)
                }
              }}
              className="flex w-full items-center gap-2 px-2.5 py-1.5 text-red-400 hover:bg-red-600 hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              Delete Plan
            </button>
          </div>
        )}
      </div>

      {/* Inline New Plan Input */}
      {creatingPlan && (
        <form onSubmit={handleCreatePlanSubmit} className="border-b border-studio-border bg-[#131317] p-2 space-y-1.5">
          <input
            type="text"
            autoFocus
            value={newPlanName}
            onChange={(e) => setNewPlanName(e.target.value)}
            placeholder="New plan name…"
            className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
          />
          <div className="flex gap-1">
            <button type="submit" className="flex-1 rounded bg-studio-active py-0.5 text-[10px] font-semibold text-white">
              Create Plan
            </button>
            <button
              type="button"
              onClick={() => setCreatingPlan(false)}
              className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-zinc-400"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Scrollable Queue */}
      <div className="studio-scroll flex-1 overflow-y-auto py-1.5">
        {categories.length === 0 && activePlan && activePlan.items.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-4 text-center space-y-2.5">
            <p className="text-[11px] text-zinc-500">No items in this plan</p>
            <div className="flex gap-1.5 w-full">
              <button
                type="button"
                onClick={() => setAddingCategory(true)}
                className="flex flex-1 items-center justify-center gap-1 rounded border border-studio-border bg-studio-panel py-1 text-[10.5px] text-zinc-200 hover:bg-studio-hover"
              >
                <FolderPlus className="h-3 w-3" />
                Category
              </button>
              <button
                type="button"
                onClick={() => onOpenAddItem()}
                className="flex flex-1 items-center justify-center gap-1 rounded bg-studio-active py-1 text-[10.5px] font-semibold text-white hover:opacity-90"
              >
                <Plus className="h-3 w-3" />
                Item
              </button>
            </div>
          </div>
        ) : (
          categories.map((cat, catIndex) => {
            const items = activePlan?.items.filter((i) => i.section === cat.id) ?? []
            const isCollapsed = Boolean(collapsed[cat.id])
            const isConfirmDeleteCat = confirmDeleteCatId === cat.id

            return (
              <div key={cat.id} className="mb-1.5">
                {/* Category Header */}
                <div
                  className="group relative flex items-center gap-1 px-2 py-1 hover:bg-studio-panel/40"
                  onContextMenu={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    setOpenCatMenuId(cat.id)
                  }}
                >
                  {renamingCatId === cat.id ? (
                    <form
                      className="flex-1"
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (renameCatDraft.trim()) onRenameCategory(cat.id, renameCatDraft.trim())
                        setRenamingCatId(null)
                      }}
                    >
                      <input
                        type="text"
                        autoFocus
                        value={renameCatDraft}
                        onChange={(e) => setRenameCatDraft(e.target.value)}
                        onBlur={() => {
                          if (renameCatDraft.trim()) onRenameCategory(cat.id, renameCatDraft.trim())
                          setRenamingCatId(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setRenamingCatId(null)
                        }}
                        className="w-full rounded border border-indigo-500 bg-studio-chrome px-1.5 py-0.5 text-[10px] font-bold uppercase text-white focus:outline-none"
                      />
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className="flex flex-1 min-w-0 items-center gap-1 text-left text-[9.5px] font-bold uppercase tracking-[0.12em] text-zinc-500 hover:text-zinc-300 transition-colors"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="h-3 w-3 shrink-0" />
                        ) : (
                          <ChevronDown className="h-3 w-3 shrink-0" />
                        )}
                        <span className="truncate">{cat.name}</span>
                      </button>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpenAddItem(cat.id)
                          }}
                          title={`Add item to ${cat.name}`}
                          className="rounded p-0.5 text-zinc-400 hover:bg-studio-panel hover:text-white"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setOpenCatMenuId((prev) => (prev === cat.id ? null : cat.id))
                          }}
                          title="Category actions"
                          className="rounded p-0.5 text-zinc-400 hover:bg-studio-panel hover:text-white"
                        >
                          <MoreHorizontal className="h-3 w-3" />
                        </button>
                      </div>
                    </>
                  )}

                  {openCatMenuId === cat.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-2 top-full z-40 w-[165px] rounded border border-studio-border bg-[#19191D] py-1 shadow-xl text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCatMenuId(null)
                          onOpenAddItem(cat.id)
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white"
                      >
                        <Plus className="h-3 w-3" />
                        Add Item Here
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCatMenuId(null)
                          setRenamingCatId(cat.id)
                          setRenameCatDraft(cat.name)
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white"
                      >
                        <Pencil className="h-3 w-3" />
                        Rename Category
                      </button>
                      <button
                        type="button"
                        disabled={catIndex === 0}
                        onClick={() => {
                          setOpenCatMenuId(null)
                          onReorderCategory(cat.id, 'up')
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white disabled:opacity-35"
                      >
                        <ArrowUp className="h-3 w-3" />
                        Move Up
                      </button>
                      <button
                        type="button"
                        disabled={catIndex === categories.length - 1}
                        onClick={() => {
                          setOpenCatMenuId(null)
                          onReorderCategory(cat.id, 'down')
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white disabled:opacity-35"
                      >
                        <ArrowDown className="h-3 w-3" />
                        Move Down
                      </button>
                      <div className="my-1 border-t border-studio-border" />
                      <button
                        type="button"
                        onClick={() => {
                          setOpenCatMenuId(null)
                          if (items.length > 0) {
                            setConfirmDeleteCatId(cat.id)
                          } else {
                            onDeleteCategory(cat.id)
                          }
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1 text-red-400 hover:bg-red-600 hover:text-white"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete Category
                      </button>
                    </div>
                  )}
                </div>

                {isConfirmDeleteCat && (
                  <div className="mx-2 mb-1 rounded border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-[10px] space-y-1">
                    <p className="text-red-200">
                      Delete &ldquo;{cat.name}&rdquo; and its {items.length} item(s)?
                    </p>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCategory(cat.id)
                          setConfirmDeleteCatId(null)
                        }}
                        className="rounded bg-red-600 px-2 py-0.5 font-semibold text-white hover:bg-red-500"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteCatId(null)}
                        className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-zinc-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {!isCollapsed && (
                  <div className="space-y-0.5 px-1.5">
                    {items.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => onOpenAddItem(cat.id)}
                        className="w-full rounded px-2 py-1 text-left text-[10px] italic text-zinc-600 hover:bg-studio-panel/40 hover:text-zinc-400"
                      >
                        No items — click + to add
                      </button>
                    ) : (
                      items.map((item, idx) => {
                        const isSelected = item.id === activeItemId
                        const isLive = item.id === liveItemId
                        const isConfirmDel = confirmDeleteItemId === item.id

                        if (isConfirmDel) {
                          return (
                            <div
                              key={item.id}
                              className="flex items-center justify-between gap-1 rounded border border-red-500/40 bg-red-500/10 px-2 py-1 text-[10px]"
                            >
                              <span className="truncate text-red-200">Delete?</span>
                              <div className="flex gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteItem(item.id)
                                    setConfirmDeleteItemId(null)
                                  }}
                                  className="rounded bg-red-600 px-1.5 py-0.5 font-semibold text-white"
                                >
                                  Yes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteItemId(null)}
                                  className="rounded bg-studio-panel px-1.5 py-0.5 text-zinc-300"
                                >
                                  No
                                </button>
                              </div>
                            </div>
                          )
                        }

                        if (renamingItemId === item.id) {
                          return (
                            <form
                              key={item.id}
                              className="px-1"
                              onSubmit={(e) => {
                                e.preventDefault()
                                if (renameItemDraft.trim()) onRenameItem(item.id, renameItemDraft.trim())
                                setRenamingItemId(null)
                              }}
                            >
                              <input
                                type="text"
                                autoFocus
                                value={renameItemDraft}
                                onChange={(e) => setRenameItemDraft(e.target.value)}
                                onBlur={() => {
                                  if (renameItemDraft.trim()) onRenameItem(item.id, renameItemDraft.trim())
                                  setRenamingItemId(null)
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') setRenamingItemId(null)
                                }}
                                className="w-full rounded border border-indigo-500 bg-studio-chrome px-2 py-0.5 text-[11px] text-white focus:outline-none"
                              />
                            </form>
                          )
                        }

                        return (
                          <div
                            key={item.id}
                            className={`group relative flex w-full items-center gap-1.5 rounded-[4px] px-2 py-[5px] text-left text-[11.5px] transition-colors ${
                              isSelected
                                ? 'bg-studio-active font-semibold text-white'
                                : 'text-zinc-300 hover:bg-studio-panel/80 hover:text-white'
                            }`}
                            onContextMenu={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              setOpenItemMenuId(item.id)
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => onSelectItem(item.id)}
                              className="flex flex-1 min-w-0 items-center gap-2 text-left"
                            >
                              <span
                                className="h-2 w-1 shrink-0 rounded-full"
                                style={{ backgroundColor: item.accentColor }}
                              />
                              {renderItemIcon(item)}
                              <span className="flex-1 truncate">{item.title}</span>
                              {isLive && (
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    isSelected ? 'bg-white' : 'bg-red-400'
                                  }`}
                                  title="Currently Live"
                                />
                              )}
                            </button>

                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setOpenItemMenuId((prev) => (prev === item.id ? null : item.id))
                                }}
                                title="Item actions"
                                className="rounded p-0.5 text-zinc-300 hover:bg-black/30 hover:text-white"
                              >
                                <MoreHorizontal className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setConfirmDeleteItemId(item.id)
                                }}
                                title="Delete item"
                                className="rounded p-0.5 text-zinc-300 hover:bg-red-600 hover:text-white"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>

                            {openItemMenuId === item.id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-1 top-full z-40 w-[155px] rounded border border-studio-border bg-[#19191D] py-1 shadow-xl text-[11px] font-normal"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenItemMenuId(null)
                                    setRenamingItemId(item.id)
                                    setRenameItemDraft(item.title)
                                  }}
                                  className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white"
                                >
                                  <Pencil className="h-3 w-3" />
                                  Rename
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenItemMenuId(null)
                                    onOpenEditItem(item)
                                  }}
                                  className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white"
                                >
                                  <FileText className="h-3 w-3" />
                                  Edit Details
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenItemMenuId(null)
                                    onDuplicateItem(item.id)
                                  }}
                                  className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white"
                                >
                                  <Copy className="h-3 w-3" />
                                  Duplicate
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => {
                                    setOpenItemMenuId(null)
                                    onReorderItem(item.id, 'up')
                                  }}
                                  className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white disabled:opacity-35"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                  Move Up
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === items.length - 1}
                                  onClick={() => {
                                    setOpenItemMenuId(null)
                                    onReorderItem(item.id, 'down')
                                  }}
                                  className="flex w-full items-center gap-2 px-2.5 py-1 text-zinc-200 hover:bg-studio-active hover:text-white disabled:opacity-35"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                  Move Down
                                </button>
                                <div className="my-1 border-t border-studio-border" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenItemMenuId(null)
                                    setConfirmDeleteItemId(item.id)
                                  }}
                                  className="flex w-full items-center gap-2 px-2.5 py-1 text-red-400 hover:bg-red-600 hover:text-white"
                                >
                                  <Trash2 className="h-3 w-3" />
                                  Delete Item
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}

        {/* Inline Add Category Form */}
        {addingCategory ? (
          <form onSubmit={(e) => handleAddCategorySubmit(e)} className="mx-2 mt-2 rounded border border-studio-border bg-[#131317] p-2 space-y-1.5">
            <input
              type="text"
              autoFocus
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="Category name…"
              className="w-full rounded border border-studio-border bg-studio-chrome px-2 py-1 text-[11px] text-white focus:border-indigo-500 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1">
              {CATEGORY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddCategorySubmit(undefined, preset)}
                  className="rounded border border-studio-border bg-studio-panel px-1.5 py-0.5 text-[9.5px] text-zinc-300 hover:bg-studio-active hover:text-white"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              <button type="submit" className="flex-1 rounded bg-studio-active py-0.5 text-[10px] font-semibold text-white">
                Add
              </button>
              <button
                type="button"
                onClick={() => setAddingCategory(false)}
                className="rounded border border-studio-border bg-studio-panel px-2 py-0.5 text-[10px] text-zinc-400"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          activePlan && (
            <button
              type="button"
              onClick={() => setAddingCategory(true)}
              className="mx-2 mt-2 flex w-[calc(100%-16px)] items-center justify-center gap-1 rounded border border-dashed border-studio-border py-1 text-[10px] text-zinc-500 hover:border-zinc-500 hover:text-zinc-200"
            >
              <FolderPlus className="h-3 w-3" />
              Add Category
            </button>
          )
        )}
      </div>

      {/* Bottom status footer */}
      <div className="flex h-[26px] shrink-0 items-center justify-between border-t border-studio-border px-2.5 text-[10px] text-zinc-500 tabular-nums">
        <span>
          {activePlan?.items.length ?? 0} {(activePlan?.items.length ?? 0) === 1 ? 'item' : 'items'}
        </span>
        <span className="truncate">{activePlan?.name ?? ''}</span>
      </div>
    </aside>
  )
}
