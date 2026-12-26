export const TOPBAR_HEIGHT = 38

export const GIF_EXTENSIONS = ['gif'] as const
export const VIDEO_EXTENSIONS = [
  'mp4',
  'webm',
  'mov',
  'm4v',
  'mkv',
  'avi',
  'wmv',
  'ogv',
  'flv',
  'mpeg',
  'mpg'
] as const

export const ALLOWED_MEDIA_EXTENSIONS = [
  ...GIF_EXTENSIONS,
  ...VIDEO_EXTENSIONS
] as const

const GIF_EXT_SET = new Set<string>(GIF_EXTENSIONS.map((e) => `.${e}`))
const VIDEO_EXT_SET = new Set<string>(VIDEO_EXTENSIONS.map((e) => `.${e}`))

export const MEDIA_MIME_MAP: Record<string, string> = {
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.wmv': 'video/x-ms-wmv',
  '.ogv': 'video/ogg',
  '.flv': 'video/x-flv',
  '.mpeg': 'video/mpeg',
  '.mpg': 'video/mpeg'
}

export function classifyMediaExtension(extWithDot: string): 'gif' | 'video' | null {
  const lower = extWithDot.toLowerCase()
  if (GIF_EXT_SET.has(lower)) return 'gif'
  if (VIDEO_EXT_SET.has(lower)) return 'video'
  return null
}

export function isAllowedMediaExtension(extWithDot: string): boolean {
  return classifyMediaExtension(extWithDot) !== null
}

// --- Edit Mode Slide Content Allowlists (kept strictly separate from motion-loop Media tab) ---
export const ALLOWED_SLIDE_IMAGE_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'jfif',
  'pjpeg',
  'pjp',
  'webp',
  'gif',
  'apng',
  'bmp',
  'dib',
  'svg',
  'ico',
  'avif',
  'tif',
  'tiff',
  'heic',
  'heif'
] as const

export const ALLOWED_PRESENTATION_EXTENSIONS = [
  'pptx',
  'ppt',
  'ppsx',
  'pps',
  'pptm',
  'ppsm',
  'potx',
  'pot',
  'odp'
] as const

const SLIDE_IMAGE_EXT_SET = new Set<string>(ALLOWED_SLIDE_IMAGE_EXTENSIONS.map((e) => `.${e}`))
const PRESENTATION_EXT_SET = new Set<string>(ALLOWED_PRESENTATION_EXTENSIONS.map((e) => `.${e}`))

export const SLIDE_IMAGE_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.pjpeg': 'image/jpeg',
  '.pjp': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.apng': 'image/apng',
  '.bmp': 'image/bmp',
  '.dib': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.heic': 'image/heic',
  '.heif': 'image/heif'
}

export function isAllowedSlideImageExtension(extWithDot: string): boolean {
  return SLIDE_IMAGE_EXT_SET.has(extWithDot.toLowerCase())
}

export function isAllowedPresentationExtension(extWithDot: string): boolean {
  return PRESENTATION_EXT_SET.has(extWithDot.toLowerCase())
}

export function getSlideImageMimeType(extWithDot: string): string {
  return SLIDE_IMAGE_MIME_MAP[extWithDot.toLowerCase()] ?? 'application/octet-stream'
}

export function toSlideAssetUrl(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  return `slide-asset://local/${normalized
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`
}
