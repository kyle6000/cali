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
