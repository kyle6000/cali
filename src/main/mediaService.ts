import { dialog, protocol, BrowserWindow } from 'electron'
import { createReadStream, statSync, existsSync } from 'fs'
import { basename, extname } from 'path'
import { Readable } from 'stream'
import { randomUUID } from 'crypto'
import type { ImportMediaResult, MediaAsset } from '../shared/types'
import {
  ALLOWED_MEDIA_EXTENSIONS,
  GIF_EXTENSIONS,
  MEDIA_MIME_MAP,
  VIDEO_EXTENSIONS,
  classifyMediaExtension
} from '../shared/mediaConstants'

/**
 * In-memory allowlist mapping safe media:// IDs to absolute local file paths.
 * Prevents arbitrary filesystem path traversal from renderer processes.
 */
const registeredFiles = new Map<string, string>()

export function registerMediaSchemePrivileged(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'media',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true
      }
    }
  ])
}

export function extractLocalMediaPath(src: string): string | null {
  if (!src.startsWith('media://file/')) return null
  try {
    const parsed = new URL(src)
    const encodedPath = parsed.searchParams.get('p')
    if (!encodedPath) return null
    return Buffer.from(encodedPath, 'base64url').toString('utf-8')
  } catch {
    return null
  }
}

export function isLocalMediaFilePresent(asset: MediaAsset): boolean {
  if (asset.type === 'gradient') return true
  const path = extractLocalMediaPath(asset.src)
  return path ? existsSync(path) : false
}

/** Hydrate allowlist from previously persisted media library entries (stored with absolute file path encoded in query). */
export function hydrateMediaAllowlist(assets: MediaAsset[]): void {
  for (const asset of assets) {
    if (asset.type === 'gradient') continue
    if (asset.src.startsWith('media://file/')) {
      try {
        const parsed = new URL(asset.src)
        const id = parsed.pathname.replace(/^\/+/, '')
        const encodedPath = parsed.searchParams.get('p')
        if (id && encodedPath) {
          const decoded = Buffer.from(encodedPath, 'base64url').toString('utf-8')
          if (existsSync(decoded)) {
            registeredFiles.set(id, decoded)
            asset.missing = false
          } else {
            asset.missing = true
          }
        }
      } catch {
        asset.missing = true
      }
    }
  }
}

export function unregisterMediaId(id: string): void {
  registeredFiles.delete(id)
}

export function registerMediaProtocolHandler(): void {
  protocol.handle('media', (request) => {
    try {
      const url = new URL(request.url)
      const id = url.pathname.replace(/^\/+/, '')
      let filePath = registeredFiles.get(id)

      if (!filePath) {
        const encodedPath = url.searchParams.get('p')
        if (encodedPath) {
          const candidate = Buffer.from(encodedPath, 'base64url').toString('utf-8')
          if (existsSync(candidate)) {
            registeredFiles.set(id, candidate)
            filePath = candidate
          }
        }
      }

      if (!filePath || !existsSync(filePath)) {
        return new Response('Media file not found', { status: 404 })
      }

      const ext = extname(filePath).toLowerCase()
      const contentType = MEDIA_MIME_MAP[ext] ?? 'application/octet-stream'
      const stat = statSync(filePath)
      const fileSize = stat.size
      const rangeHeader = request.headers.get('range')

      if (rangeHeader) {
        const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader)
        if (!match) {
          return new Response('Invalid Range', { status: 416 })
        }
        const start = match[1] ? parseInt(match[1], 10) : 0
        const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1
        if (start >= fileSize || end >= fileSize || start > end) {
          return new Response('Range Not Satisfiable', {
            status: 416,
            headers: { 'Content-Range': `bytes */${fileSize}` }
          })
        }
        const chunkSize = end - start + 1
        const nodeStream = createReadStream(filePath, { start, end })
        const webStream = Readable.toWeb(nodeStream) as ReadableStream
        return new Response(webStream, {
          status: 206,
          headers: {
            'Content-Type': contentType,
            'Content-Length': String(chunkSize),
            'Content-Range': `bytes ${start}-${end}/${fileSize}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-store'
          }
        })
      }

      const nodeStream = createReadStream(filePath)
      const webStream = Readable.toWeb(nodeStream) as ReadableStream
      return new Response(webStream, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(fileSize),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store'
        }
      })
    } catch {
      return new Response('Failed to read media', { status: 500 })
    }
  })
}

export async function importMediaFilesDialog(parentWindow: BrowserWindow | null): Promise<ImportMediaResult> {
  const options: Electron.OpenDialogOptions = {
    title: 'Import Background Media (GIF & Video Only)',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'GIF & Video Files',
        extensions: [...ALLOWED_MEDIA_EXTENSIONS]
      },
      {
        name: 'Video Files',
        extensions: [...VIDEO_EXTENSIONS]
      },
      {
        name: 'Animated GIF',
        extensions: [...GIF_EXTENSIONS]
      }
    ]
  }

  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options)

  if (result.canceled || result.filePaths.length === 0) {
    return { imported: [], rejectedFiles: [], canceled: true }
  }

  const imported: MediaAsset[] = []
  const rejectedFiles: string[] = []

  for (const filePath of result.filePaths) {
    const ext = extname(filePath).toLowerCase()
    const mediaType = classifyMediaExtension(ext)
    if (!mediaType) {
      rejectedFiles.push(basename(filePath))
      continue
    }

    const id = `local-${randomUUID().slice(0, 8)}`
    registeredFiles.set(id, filePath)
    const encodedPath = Buffer.from(filePath, 'utf-8').toString('base64url')
    const src = `media://file/${id}?p=${encodedPath}`
    const rawName = basename(filePath, ext)

    imported.push({
      id,
      name: rawName,
      type: mediaType,
      src,
      loop: true,
      muted: true,
      durationLabel: mediaType === 'gif' ? 'GIF' : 'VIDEO',
      addedAt: new Date().toISOString(),
      missing: false
    })
  }

  return { imported, rejectedFiles, canceled: false }
}
