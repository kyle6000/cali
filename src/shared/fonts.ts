export interface FontPreset {
  id: string
  label: string
  category: 'Sans' | 'Display' | 'Serif' | 'Mono'
  cssFamily: string
}

export const FONT_SIZE_MIN = 24
export const FONT_SIZE_MAX = 112
export const FONT_SIZE_DEFAULT = 56
export const FONT_SIZE_PRESETS = [32, 40, 48, 56, 64, 72, 84, 96] as const

export const FONT_PRESETS: FontPreset[] = [
  {
    id: 'modern-sans',
    label: 'Modern Sans',
    category: 'Sans',
    cssFamily: "'Segoe UI', 'Inter', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif"
  },
  {
    id: 'geometric-sans',
    label: 'Geometric Sans',
    category: 'Sans',
    cssFamily: "'Century Gothic', 'Trebuchet MS', 'Avenir', 'Segoe UI', sans-serif"
  },
  {
    id: 'clean-sans',
    label: 'Clean Sans',
    category: 'Sans',
    cssFamily: "'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif"
  },
  {
    id: 'arial',
    label: 'Arial',
    category: 'Sans',
    cssFamily: "Arial, 'Liberation Sans', Helvetica, sans-serif"
  },
  {
    id: 'calibri',
    label: 'Calibri',
    category: 'Sans',
    cssFamily: "Calibri, 'Candara', 'Segoe UI', Arial, sans-serif"
  },
  {
    id: 'condensed-bold',
    label: 'Condensed Bold',
    category: 'Display',
    cssFamily: "'Arial Narrow', 'Barlow Condensed', Impact, 'Segoe UI', sans-serif"
  },
  {
    id: 'heavy-display',
    label: 'Heavy Display',
    category: 'Display',
    cssFamily: "'Impact', 'Arial Black', 'Trebuchet MS', sans-serif"
  },
  {
    id: 'georgia',
    label: 'Georgia',
    category: 'Serif',
    cssFamily: "Georgia, 'Liberation Serif', Cambria, 'Times New Roman', serif"
  },
  {
    id: 'editorial-serif',
    label: 'Editorial Serif',
    category: 'Serif',
    cssFamily: "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif"
  },
  {
    id: 'times-new-roman',
    label: 'Times New Roman',
    category: 'Serif',
    cssFamily: "'Times New Roman', Times, 'Liberation Serif', serif"
  },
  {
    id: 'mono',
    label: 'Mono',
    category: 'Mono',
    cssFamily: "'Consolas', 'Courier New', 'Liberation Mono', monospace"
  }
]

export function getFontPreset(id?: string): FontPreset {
  return FONT_PRESETS.find((f) => f.id === id) ?? FONT_PRESETS[0]
}

export function resolveFontFamily(fontFamilyId?: string): string {
  return getFontPreset(fontFamilyId).cssFamily
}

export function clampFontSize(size: number): number {
  if (!Number.isFinite(size)) return FONT_SIZE_DEFAULT
  return Math.max(FONT_SIZE_MIN, Math.min(FONT_SIZE_MAX, Math.round(size)))
}
