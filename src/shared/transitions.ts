import type { GlobalTransitionConfig, TransitionConfig, TransitionEasing, TransitionEffect } from './types'

export interface TransitionEffectMeta {
  id: TransitionEffect
  label: string
  shortLabel: string
  description: string
}

export interface TransitionEasingMeta {
  id: TransitionEasing
  label: string
  css: string
}

export const TRANSITION_DURATION_MIN = 0
export const TRANSITION_DURATION_MAX = 3000
export const TRANSITION_DURATION_STEP = 50
export const TRANSITION_DELAY_MIN = 0
export const TRANSITION_DELAY_MAX = 1000
export const TRANSITION_DELAY_STEP = 50

export const TRANSITION_EFFECTS: TransitionEffectMeta[] = [
  { id: 'cut', label: 'Cut (Instant)', shortLabel: 'Cut', description: 'Immediate 0ms swap' },
  { id: 'dissolve', label: 'Dissolve', shortLabel: 'Dissolve', description: 'Smooth cross-fade' },
  { id: 'fade-black', label: 'Fade Through Black', shortLabel: 'Fade Black', description: 'Dip out then fade in' },
  { id: 'push-left', label: 'Push Left', shortLabel: 'Push ←', description: 'Slide incoming from right' },
  { id: 'push-right', label: 'Push Right', shortLabel: 'Push →', description: 'Slide incoming from left' },
  { id: 'push-up', label: 'Push Up', shortLabel: 'Push ↑', description: 'Slide incoming from bottom' },
  { id: 'push-down', label: 'Push Down', shortLabel: 'Push ↓', description: 'Slide incoming from top' },
  { id: 'zoom-in', label: 'Zoom In', shortLabel: 'Zoom In', description: 'Subtle scale-up reveal' },
  { id: 'zoom-out', label: 'Zoom Out', shortLabel: 'Zoom Out', description: 'Gentle pull-back reveal' },
  { id: 'wipe-left', label: 'Wipe Left', shortLabel: 'Wipe ←', description: 'Clip wipe from right edge' },
  { id: 'wipe-right', label: 'Wipe Right', shortLabel: 'Wipe →', description: 'Clip wipe from left edge' },
  { id: 'blur-fade', label: 'Blur Fade', shortLabel: 'Blur', description: 'Soft focus dissolve' }
]

export const TRANSITION_EASINGS: TransitionEasingMeta[] = [
  { id: 'linear', label: 'Linear', css: 'linear' },
  { id: 'ease', label: 'Ease', css: 'ease' },
  { id: 'ease-in', label: 'Ease In', css: 'cubic-bezier(0.42, 0, 1, 1)' },
  { id: 'ease-out', label: 'Ease Out', css: 'cubic-bezier(0, 0, 0.58, 1)' },
  { id: 'ease-in-out', label: 'Ease In-Out', css: 'cubic-bezier(0.42, 0, 0.58, 1)' },
  { id: 'cinematic', label: 'Cinematic', css: 'cubic-bezier(0.22, 1, 0.36, 1)' }
]

export const DEFAULT_SLIDE_TRANSITION: TransitionConfig = {
  effect: 'dissolve',
  durationMs: 450,
  easing: 'cinematic',
  delayMs: 0
}

export const DEFAULT_MEDIA_TRANSITION: TransitionConfig = {
  effect: 'dissolve',
  durationMs: 800,
  easing: 'ease-in-out',
  delayMs: 0
}

export const DEFAULT_GLOBAL_TRANSITIONS: GlobalTransitionConfig = {
  slide: { ...DEFAULT_SLIDE_TRANSITION },
  media: { ...DEFAULT_MEDIA_TRANSITION }
}

export function getTransitionLabel(effect: TransitionEffect): string {
  return TRANSITION_EFFECTS.find((t) => t.id === effect)?.shortLabel ?? 'Dissolve'
}

export function getEasingCss(easing: TransitionEasing): string {
  return TRANSITION_EASINGS.find((e) => e.id === easing)?.css ?? 'cubic-bezier(0.22, 1, 0.36, 1)'
}

export function clampTransitionConfig(config?: Partial<TransitionConfig>, fallback: TransitionConfig = DEFAULT_SLIDE_TRANSITION): TransitionConfig {
  const validEffect = TRANSITION_EFFECTS.some((e) => e.id === config?.effect)
    ? (config!.effect as TransitionEffect)
    : fallback.effect
  const validEasing = TRANSITION_EASINGS.some((e) => e.id === config?.easing)
    ? (config!.easing as TransitionEasing)
    : fallback.easing
  const rawDuration = typeof config?.durationMs === 'number' && Number.isFinite(config.durationMs)
    ? config.durationMs
    : fallback.durationMs
  const rawDelay = typeof config?.delayMs === 'number' && Number.isFinite(config.delayMs)
    ? config.delayMs
    : fallback.delayMs

  return {
    effect: validEffect,
    durationMs: Math.max(TRANSITION_DURATION_MIN, Math.min(TRANSITION_DURATION_MAX, Math.round(rawDuration / TRANSITION_DURATION_STEP) * TRANSITION_DURATION_STEP)),
    easing: validEasing,
    delayMs: Math.max(TRANSITION_DELAY_MIN, Math.min(TRANSITION_DELAY_MAX, Math.round(rawDelay / TRANSITION_DELAY_STEP) * TRANSITION_DELAY_STEP))
  }
}

export function formatTransitionSummary(config: TransitionConfig): string {
  if (config.effect === 'cut' || config.durationMs === 0) return 'Cut'
  const sec = (config.durationMs / 1000).toFixed(config.durationMs % 100 === 0 ? 1 : 2)
  return `${getTransitionLabel(config.effect)} · ${sec}s`
}

export function resolveEffectiveTransition(
  override: TransitionConfig | undefined,
  globalDefault: TransitionConfig
): TransitionConfig {
  return override ? clampTransitionConfig(override, globalDefault) : clampTransitionConfig(globalDefault, DEFAULT_SLIDE_TRANSITION)
}
