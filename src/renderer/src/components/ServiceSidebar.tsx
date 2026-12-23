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
  Sparkles
} from 'lucide-react'
import type { ServiceItem, ServicePlan, ServiceSectionKey } from '@shared/types'

interface ServiceSidebarProps {
  plans: ServicePlan[]
  activePlanId: string
  activeItemId: string
  liveItemId: string | null
  onSelectPlan: (planId: string) => void
  onSelectItem: (itemId: string) => void
  onOpenAddItem: () => void
}

const SECTION_META: Array<{ key: ServiceSectionKey; label: string }> = [
  { key: 'pre-service', label: 'PRE-SERVICE' },
  { key: 'worship', label: 'WORSHIP SET' },
  { key: 'message', label: 'MESSAGE' },
  { key: 'closing', label: 'CLOSING' }
]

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
  onOpenAddItem
}) => {
  const activePlan = plans.find((p) => p.id === activePlanId) ?? plans[0]
  const [collapsed, setCollapsed] = useState<Record<ServiceSectionKey, boolean>>({
    'pre-service': false,
    worship: false,
    message: false,
    closing: false
  })

  const toggleSection = (key: ServiceSectionKey): void => {
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <aside className="flex w-[19%] min-w-[210px] max-w-[270px] shrink-0 flex-col border-r border-studio-border bg-studio-sidebar">
      {/* Plan Header Selector */}
      <div className="flex h-[36px] shrink-0 items-center justify-between gap-1.5 border-b border-studio-border px-2">
        <div className="relative flex-1 min-w-0">
          <select
            value={activePlan?.id ?? ''}
            onChange={(e) => onSelectPlan(e.target.value)}
            className="w-full appearance-none truncate rounded border border-studio-border bg-studio-panel px-2.5 py-1 pr-6 text-[11px] font-semibold text-zinc-100 focus:border-indigo-500 focus:outline-none cursor-pointer"
          >
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.dateLabel}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-400" />
        </div>
        <button
          type="button"
          onClick={onOpenAddItem}
          title="Add service item"
          className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded border border-studio-border bg-studio-panel text-zinc-300 hover:bg-studio-hover hover:text-white transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scrollable Queue */}
      <div className="studio-scroll flex-1 overflow-y-auto py-1.5">
        {SECTION_META.map(({ key, label }) => {
          const items = activePlan?.items.filter((i) => i.section === key) ?? []
          if (items.length === 0) return null
          const isCollapsed = collapsed[key]

          return (
            <div key={key} className="mb-1.5">
              <button
                type="button"
                onClick={() => toggleSection(key)}
                className="flex w-full items-center gap-1 px-2.5 py-1 text-left text-[9.5px] font-bold uppercase tracking-[0.12em] text-zinc-500 hover:text-zinc-300 transition-colors"
              >
                {isCollapsed ? (
                  <ChevronRight className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
                <span>{label}</span>
              </button>

              {!isCollapsed && (
                <div className="space-y-0.5 px-1.5">
                  {items.map((item) => {
                    const isSelected = item.id === activeItemId
                    const isLive = item.id === liveItemId
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectItem(item.id)}
                        className={`group flex w-full items-center gap-2 rounded-[4px] px-2 py-[5px] text-left text-[11.5px] transition-colors ${
                          isSelected
                            ? 'bg-studio-active font-semibold text-white'
                            : 'text-zinc-300 hover:bg-studio-panel/80 hover:text-white'
                        }`}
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
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Bottom status footer */}
      <div className="flex h-[26px] shrink-0 items-center justify-between border-t border-studio-border px-2.5 text-[10px] text-zinc-500 tabular-nums">
        <span>{activePlan?.items.length ?? 0} items</span>
        <span className="truncate">{activePlan?.name}</span>
      </div>
    </aside>
  )
}
