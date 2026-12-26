import { dialog, protocol, BrowserWindow } from 'electron'
import { execFile } from 'child_process'
import { createReadStream, statSync, existsSync, mkdirSync, rmSync } from 'fs'
import { basename, extname, join } from 'path'
import { Readable } from 'stream'
import { randomUUID } from 'crypto'
import ffmpegStatic from 'ffmpeg-static'
import type { ImportMediaResult, MediaAsset } from '../shared/types'
import {
  ALLOWED_MEDIA_EXTENSIONS,
  GIF_EXTENSIONS,
  MEDIA_MIME_MAP,
  VIDEO_EXTENSIONS,
  classifyMediaExtension
} from '../shared/mediaConstants'
import { getUserDataDir } from './store'

/**
 * In-memory allowlist mapping safe media:// IDs to absolute local file paths.
 * Prevents arbitrary filesystem path traversal from renderer processes.
 */
const registeredFiles = new Map<string, string>()

let cachedFfmpegPath: string | null | undefined = undefined

const MEDIA_CACHE_DIR = 'media-cache'

export function extractLocalMediaPath(src: string, asset?: MediaAsset): string | null {
  if (asset?.localPath) return asset.localPath
  if (src.startsWith('media://library/')) {
    try {
      const parsed = new URL(src)
      const id = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''))
      return registeredFiles.get(id) ?? null
    } catch {
      return null
    }
  }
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
  const path = extractLocalMediaPath(asset.src, asset)
  return path ? existsSync(path) : false
}

function resolveTranscodedFullPath(asset: MediaAsset): string | null {
  if (!asset.transcodedPath) return null
  const full = join(getUserDataDir(), asset.transcodedPath.replace(/\//g, process.platform === 'win32' ? '\\' : '/'))
  return existsSync(full) && statSync(full).size > 0 ? full : null
}

/** Hydrate allowlist from persisted media-library.json entries (supports transcodedPath, media://library/<id>, and legacy media://file/<id>?p=...). */
export function hydrateMediaAllowlist(assets: MediaAsset[]): void {
  for (const asset of assets) {
    if (asset.type === 'gradient') continue
    const transcodedFull = resolveTranscodedFullPath(asset)
    if (transcodedFull) {
      registeredFiles.set(asset.id, transcodedFull)
      asset.missing = false
      asset.src = `media://library/${encodeURIComponent(asset.id)}`
      continue
    }
    if (asset.localPath) {
      if (existsSync(asset.localPath)) {
        registeredFiles.set(asset.id, asset.localPath)
        asset.missing = false
        if (asset.src.startsWith('media://file/')) {
          asset.src = `media://library/${encodeURIComponent(asset.id)}`
        }
      } else {
        asset.missing = true
      }
      continue
    }
    if (asset.src.startsWith('media://library/')) {
      const existing = registeredFiles.get(asset.id)
      asset.missing = !(existing && existsSync(existing))
      continue
    }
    if (asset.src.startsWith('media://file/')) {
      try {
        const parsed = new URL(asset.src)
        const id = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''))
        const encodedPath = parsed.searchParams.get('p')
        if (id && encodedPath) {
          const decoded = Buffer.from(encodedPath, 'base64url').toString('utf-8')
          asset.localPath = decoded
          if (existsSync(decoded)) {
            registeredFiles.set(id, decoded)
            registeredFiles.set(asset.id, decoded)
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

export function deleteTranscodedCacheFile(mediaId: string): void {
  try {
    const file = join(getUserDataDir(), MEDIA_CACHE_DIR, `${mediaId}.webm`)
    if (existsSync(file)) {
      rmSync(file, { force: true })
    }
  } catch {
    // Ignore transient unlink errors
  }
}

function getMediaCacheDir(): string {
  const dir = join(getUserDataDir(), MEDIA_CACHE_DIR)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

export async function resolveFfmpegPath(): Promise<string | null> {
  if (cachedFfmpegPath !== undefined) return cachedFfmpegPath

  // 1. Prefer bundled ffmpeg-static (handling ASAR unpack path cleanly)
  if (typeof ffmpegStatic === 'string' && ffmpegStatic.length > 0) {
    const unpacked = ffmpegStatic.replace('app.asar', 'app.asar.unpacked')
    if (existsSync(unpacked)) {
      cachedFfmpegPath = unpacked
      return unpacked
    }
    if (existsSync(ffmpegStatic)) {
      cachedFfmpegPath = ffmpegStatic
      return ffmpegStatic
    }
  }

  // 2. Fallback to system ffmpeg on PATH
  const fromPath = await new Promise<string | null>((res) => {
    const probe = process.platform === 'win32' ? 'where.exe' : 'which'
    execFile(probe, ['ffmpeg'], { windowsHide: true, timeout: 4000 }, (err, stdout) => {
      if (err || !stdout.trim()) res(null)
      else res(stdout.trim().split(/\r?\n/)[0].trim())
    })
  })
  if (fromPath && existsSync(fromPath)) {
    cachedFfmpegPath = fromPath
    return fromPath
  }

  cachedFfmpegPath = null
  return null
}

export async function tryTranscodeToWebm(
  mediaId: string,
  sourcePath: string
): Promise<{ fullPath: string; relativePath: string } | null> {
  const ffmpegBin = await resolveFfmpegPath()
  if (!ffmpegBin || !existsSync(sourcePath)) return null

  const relativePath = `${MEDIA_CACHE_DIR}/${mediaId}.webm`
  const outPath = join(getMediaCacheDir(), `${mediaId}.webm`)
  if (existsSync(outPath) && statSync(outPath).size > 0) {
    return { fullPath: outPath, relativePath }
  }

  return new Promise((res) => {
    execFile(
      ffmpegBin,
      [
        '-y',
        '-i',
        sourcePath,
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-c:v',
        'libvpx-vp9',
        '-crf',
        '28',
        '-b:v',
        '0',
        '-deadline',
        'good',
        '-cpu-used',
        '4',
        '-row-mt',
        '1',
        '-vf',
        "scale='min(1920,iw)':-2",
        '-c:a',
        'libopus',
        '-b:a',
        '128k',
        '-ac',
        '2',
        outPath
      ],
      { windowsHide: true, timeout: 300000 },
      (err) => {
        if (err || !existsSync(outPath) || statSync(outPath).size === 0) {
          console.error('[ffmpeg] Transcode failed:', err?.message ?? 'empty output')
          res(null)
        } else {
          res({ fullPath: outPath, relativePath })
        }
      }
    )
  })
}

export async function transcodeMediaAsset(asset: MediaAsset): Promise<{ ok: boolean; asset?: MediaAsset; error?: string }> {
  const sourcePath = extractLocalMediaPath(asset.src, asset)
  if (!sourcePath || !existsSync(sourcePath)) {
    return { ok: false, error: 'Original source video file not found on disk.' }
  }
  const ffmpegBin = await resolveFfmpegPath()
  if (!ffmpegBin) {
    return { ok: false, error: 'FFmpeg is not available on this PC to transcode video.' }
  }
  const result = await tryTranscodeToWebm(asset.id, sourcePath)
  if (!result) {
    return { ok: false, error: 'FFmpeg transcoding failed. Verify the video file is valid.' }
  }
  registeredFiles.set(asset.id, result.fullPath)
  const updated: MediaAsset = {
    ...asset,
    src: `media://library/${encodeURIComponent(asset.id)}?v=${Date.now()}`,
    transcodedPath: result.relativePath,
    missing: false,
    hasAudio: true
  }
  return { ok: true, asset: updated }
}

export function registerMediaProtocolHandler(): void {
  protocol.handle('media', (request) => {
    try {
      const url = new URL(request.url)
      const id = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      let filePath = registeredFiles.get(id)

      if (!filePath && url.hostname === 'file') {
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
        console.error(`[media://] 404 Not Found — url=${request.url}, id=${id}, resolved=${filePath ?? 'null'}`)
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
    } catch (err) {
      console.error(`[media://] 500 Error — url=${request.url}`, err)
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
    let resolvedPath = filePath
    let transcodedPath: string | undefined
    // Auto-transcode non-WebM videos to VP9 + Opus .webm using bundled ffmpeg-static
    if (mediaType === 'video' && ext !== '.webm') {
      const transcoded = await tryTranscodeToWebm(id, filePath)
      if (transcoded) {
        resolvedPath = transcoded.fullPath
        transcodedPath = transcoded.relativePath
      }
    }
    registeredFiles.set(id, resolvedPath)
    const src = `media://library/${encodeURIComponent(id)}`
    const rawName = basename(filePath, ext)

    imported.push({
      id,
      name: rawName,
      type: mediaType,
      src,
      localPath: filePath,
      transcodedPath,
      hasAudio: mediaType === 'video',
      loop: true,
      muted: true,
      audioMuted: false,
      durationLabel: mediaType === 'gif' ? 'GIF' : 'VIDEO',
      addedAt: new Date().toISOString(),
      missing: false
    })
  }

  return { imported, rejectedFiles, canceled: false }
}
