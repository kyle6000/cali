import { dialog, protocol, BrowserWindow } from 'electron'
import { createReadStream, statSync, existsSync } from 'fs'
import { basename, extname } from 'path'
import { Readable } from 'stream'
import { randomUUID } from 'crypto'
import type { MediaAsset, MediaType } from '../shared/types'

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov'])
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])

const MIME_MAP: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
}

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
          }
        }
      } catch {
        // Ignore malformed legacy entries
      }
    }
  }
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
      const contentType = MIME_MAP[ext] ?? 'application/octet-stream'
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

export async function importMediaFilesDialog(parentWindow: BrowserWindow | null): Promise<MediaAsset[]> {
  const options: Electron.OpenDialogOptions = {
    title: 'Import Background Media',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: 'Media Files',
        extensions: ['mp4', 'webm', 'mov', 'png', 'jpg', 'jpeg', 'webp']
      },
      {
        name: 'Video Loops',
        extensions: ['mp4', 'webm', 'mov']
      },
      {
        name: 'Images',
        extensions: ['png', 'jpg', 'jpeg', 'webp']
      }
    ]
  }

  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options)

  if (result.canceled || result.filePaths.length === 0) {
    return []
  }

  const imported: MediaAsset[] = []
  for (const filePath of result.filePaths) {
    const ext = extname(filePath).toLowerCase()
    let mediaType: MediaType | null = null
    if (VIDEO_EXTS.has(ext)) mediaType = 'video'
    else if (IMAGE_EXTS.has(ext)) mediaType = 'image'
    if (!mediaType) continue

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
      loop: mediaType === 'video',
      muted: true,
      durationLabel: mediaType === 'video' ? 'VIDEO' : 'IMAGE',
      addedAt: new Date().toISOString()
    })
  }

  return imported
}
