import { BrowserWindow, dialog, protocol } from 'electron'
import { execFile, spawn, type ChildProcess } from 'child_process'
import {
  promises as fs,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync
} from 'fs'
import { tmpdir } from 'os'
import { basename, extname, join, resolve, sep, win32 } from 'path'
import { randomUUID } from 'crypto'
import JSZip from 'jszip'
import type {
  ImportSlideImagesResult,
  PresentationEngineInfo,
  PresentationImportProgress,
  ServicePlan,
  SlideImageData
} from '../shared/types'
import {
  ALLOWED_PRESENTATION_EXTENSIONS,
  ALLOWED_SLIDE_IMAGE_EXTENSIONS,
  getSlideImageMimeType,
  isAllowedPresentationExtension,
  isAllowedSlideImageExtension
} from '../shared/mediaConstants'
import { getUserDataDir } from './store'

const SLIDE_ASSETS_DIR = 'slide-assets'
const IMPORTED_PRESENTATIONS_DIR = 'imported-presentations'

let activeConversionChild: ChildProcess | null = null
let activeConversionCanceled = false
let cachedEngineInfo: PresentationEngineInfo | null = null

export function getSlideAssetsDir(): string {
  const dir = join(getUserDataDir(), SLIDE_ASSETS_DIR)
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

export function getImportedPresentationsDir(): string {
  const dir = join(getUserDataDir(), IMPORTED_PRESENTATIONS_DIR)
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  return dir
}

/**
 * Resolves a relative path strictly inside userData/slide-assets or userData/imported-presentations.
 * Uses normalized lowercase comparisons for Windows drive/path-case safety.
 * Returns null if path traversal is attempted or outside allowed roots.
 */
function resolveSafeSlideAssetPath(relativePath: string): string | null {
  const cleanRel = relativePath.replace(/\\/g, '/').replace(/^\/+/, '')
  if (!cleanRel || cleanRel.includes('\0')) return null

  const userData = resolve(getUserDataDir())
  const allowedBases = [
    resolve(userData, SLIDE_ASSETS_DIR),
    resolve(userData, IMPORTED_PRESENTATIONS_DIR)
  ]
  const candidate = resolve(userData, cleanRel)
  const candidateLower = candidate.toLowerCase()

  for (const base of allowedBases) {
    const baseWithSep = base.endsWith(sep) ? base : `${base}${sep}`
    if (candidateLower.startsWith(baseWithSep.toLowerCase())) {
      return candidate
    }
  }
  return null
}

function hasValidImageMagicBytes(filePath: string): boolean {
  try {
    const stat = statSync(filePath)
    if (!stat.isFile() || stat.size < 8) return false
    const buf = readFileSync(filePath)
    if (buf.length < 8) return false
    // PNG: 89 50 4E 47
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true
    // JPEG: FF D8 FF
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true
    // GIF: 47 49 46
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return true
    // WebP: RIFF....WEBP
    if (
      buf.length >= 12 &&
      buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
      buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
    ) {
      return true
    }
    const ext = extname(filePath).toLowerCase()
    // Allow SVG / ICO / BMP / TIFF / AVIF / HEIC when non-empty
    if (['.svg', '.ico', '.bmp', '.dib', '.tif', '.tiff', '.avif', '.heic', '.heif'].includes(ext)) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function isSlideAssetPresent(relativePath?: string | null): boolean {
  if (!relativePath) return false
  const resolved = resolveSafeSlideAssetPath(relativePath)
  if (!resolved) return false
  try {
    return existsSync(resolved) && statSync(resolved).isFile() && statSync(resolved).size > 0
  } catch {
    return false
  }
}

export function registerSlideAssetProtocolHandler(): void {
  protocol.handle('slide-asset', async (request) => {
    try {
      const url = new URL(request.url)
      // Support slide-asset://local/<encodedRelativePath> AND recover if host holds first segment
      const rawSegments = url.pathname
        .split('/')
        .filter(Boolean)
        .map((seg) => decodeURIComponent(seg))
      const decodedPath =
        url.hostname && url.hostname !== 'local'
          ? [decodeURIComponent(url.hostname), ...rawSegments].join('/')
          : rawSegments.join('/')

      const filePath = resolveSafeSlideAssetPath(decodedPath)
      if (!filePath) {
        console.error(`[slide-asset://] 403 Forbidden — url=${request.url}, decoded=${decodedPath}`)
        return new Response('Forbidden', { status: 403 })
      }
      if (!existsSync(filePath)) {
        console.error(`[slide-asset://] 404 Not Found — url=${request.url}, resolved=${filePath}`)
        return new Response('Slide asset not found', { status: 404 })
      }
      const stat = statSync(filePath)
      if (!stat.isFile() || stat.size === 0) {
        console.error(`[slide-asset://] 404 Empty or non-file — url=${request.url}, resolved=${filePath}`)
        return new Response('Slide asset not found or empty', { status: 404 })
      }

      const ext = extname(filePath).toLowerCase()
      const contentType = getSlideImageMimeType(ext)
      const buffer = await fs.readFile(filePath)
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(buffer.byteLength),
          'Cache-Control': 'public, max-age=3600'
        }
      })
    } catch (err) {
      console.error(`[slide-asset://] 500 Error — url=${request.url}`, err)
      return new Response('Failed to read slide asset', { status: 500 })
    }
  })
}

function runExecFile(
  cmd: string,
  args: string[],
  options?: { env?: NodeJS.ProcessEnv; timeout?: number }
): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((res) => {
    const child = execFile(
      cmd,
      args,
      {
        env: options?.env ?? process.env,
        timeout: options?.timeout ?? 180000,
        windowsHide: true,
        maxBuffer: 16 * 1024 * 1024
      },
      (err, stdout, stderr) => {
        if (err && typeof (err as { code?: unknown }).code === 'number') {
          res({ stdout: String(stdout ?? ''), stderr: String(stderr ?? ''), code: (err as { code: number }).code })
        } else if (err) {
          res({ stdout: String(stdout ?? ''), stderr: String(stderr || err.message), code: 1 })
        } else {
          res({ stdout: String(stdout ?? ''), stderr: String(stderr ?? ''), code: 0 })
        }
      }
    )
    activeConversionChild = child
    child.on('exit', () => {
      if (activeConversionChild === child) {
        activeConversionChild = null
      }
    })
  })
}

/**
 * Converts copied .tif/.tiff/.bmp/.dib images to PNG on Windows using built-in System.Drawing.
 * Uses environment variables exclusively — zero user path interpolation!
 */
async function convertRasterToPngWindows(srcPath: string, dstPngPath: string): Promise<boolean> {
  if (process.platform !== 'win32') return false
  const psScript = [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -AssemblyName System.Drawing',
    '$img = [System.Drawing.Image]::FromFile($env:SRC_IMG)',
    'try {',
    '  $img.Save($env:DST_PNG, [System.Drawing.Imaging.ImageFormat]::Png)',
    '} finally {',
    '  $img.Dispose()',
    '}'
  ].join('\n')

  const res = await runExecFile(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
    {
      env: { ...process.env, SRC_IMG: srcPath, DST_PNG: dstPngPath },
      timeout: 30000
    }
  )
  return res.code === 0 && existsSync(dstPngPath)
}

export async function importSlideImages(
  parentWindow: BrowserWindow | null,
  providedPaths?: string[]
): Promise<ImportSlideImagesResult> {
  let filePaths: string[] = []
  if (Array.isArray(providedPaths) && providedPaths.length > 0) {
    filePaths = providedPaths.filter((p) => typeof p === 'string' && p.length > 0)
  } else {
    const options: Electron.OpenDialogOptions = {
      title: 'Import Image Slide(s)',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'All Slide Images', extensions: [...ALLOWED_SLIDE_IMAGE_EXTENSIONS] },
        { name: 'Common Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    }
    const result = parentWindow
      ? await dialog.showOpenDialog(parentWindow, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: true, canceled: true, assets: [], rejectedFiles: [], warnings: [] }
    }
    filePaths = result.filePaths
  }

  const assetsDir = getSlideAssetsDir()
  const assets: SlideImageData[] = []
  const rejectedFiles: string[] = []
  const warnings: string[] = []

  for (const srcFile of filePaths) {
    const ext = extname(srcFile).toLowerCase()
    if (!isAllowedSlideImageExtension(ext) || !existsSync(srcFile)) {
      rejectedFiles.push(basename(srcFile))
      continue
    }

    const assetId = randomUUID().slice(0, 12)
    let destExt = ext
    let destName = `${assetId}${destExt}`
    let destPath = join(assetsDir, destName)

    try {
      await fs.copyFile(srcFile, destPath)

      // On Windows, convert TIFF/BMP/DIB copies to PNG for reliable Chromium rendering
      if (process.platform === 'win32' && ['.tif', '.tiff', '.bmp', '.dib'].includes(ext)) {
        const pngName = `${assetId}.png`
        const pngPath = join(assetsDir, pngName)
        const ok = await convertRasterToPngWindows(destPath, pngPath)
        if (ok) {
          await fs.unlink(destPath).catch(() => {})
          destExt = '.png'
          destName = pngName
          destPath = pngPath
        } else {
          warnings.push(`Could not auto-convert ${basename(srcFile)}; Chromium may require PNG/JPG.`)
        }
      }

      assets.push({
        assetId,
        fileName: basename(srcFile),
        relativePath: `${SLIDE_ASSETS_DIR}/${destName}`,
        mimeType: getSlideImageMimeType(destExt),
        fit: 'contain',
        bgColor: '#000000'
      })
    } catch (err) {
      warnings.push(`Failed to copy ${basename(srcFile)}: ${err instanceof Error ? err.message : 'unknown error'}`)
      rejectedFiles.push(basename(srcFile))
    }
  }

  return {
    ok: true,
    canceled: false,
    assets,
    rejectedFiles,
    warnings
  }
}

export function findLibreOfficePath(): string | null {
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
          'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe'
        ]
      : process.platform === 'darwin'
        ? ['/Applications/LibreOffice.app/Contents/MacOS/soffice']
        : ['/usr/bin/soffice', '/usr/local/bin/soffice']

  for (const c of candidates) {
    if (existsSync(c)) return c
  }
  return null
}

async function detectCommandOnPath(cmd: string): Promise<string | null> {
  const probe = process.platform === 'win32' ? 'where.exe' : 'which'
  const res = await runExecFile(probe, [cmd], { timeout: 5000 })
  if (res.code === 0 && res.stdout.trim()) {
    return res.stdout.trim().split(/\r?\n/)[0].trim()
  }
  return null
}

export async function detectPresentationEngine(forceRefresh = false): Promise<PresentationEngineInfo> {
  if (cachedEngineInfo && !forceRefresh) return cachedEngineInfo

  let powerpoint = false
  if (process.platform === 'win32') {
    const res = await runExecFile(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "if ([Type]::GetTypeFromProgID('PowerPoint.Application')) { 'YES' } else { 'NO' }"
      ],
      { timeout: 6000 }
    )
    powerpoint = res.code === 0 && res.stdout.trim() === 'YES'
  }

  let libreoffice = Boolean(findLibreOfficePath())
  if (!libreoffice) {
    libreoffice = Boolean(await detectCommandOnPath('soffice'))
  }

  cachedEngineInfo = { powerpoint, libreoffice }
  return cachedEngineInfo
}

export function cancelPresentationImport(): void {
  activeConversionCanceled = true
  if (activeConversionChild) {
    try {
      activeConversionChild.kill('SIGTERM')
    } catch {
      // Ignore already exited
    }
    activeConversionChild = null
  }
}

export interface ConvertedPresentationSlide {
  kind: 'image' | 'lyric'
  imageData?: SlideImageData
  lines: string[]
  speakerNotes?: string
}

export interface ConvertPresentationResult {
  ok: boolean
  canceled?: boolean
  deckId?: string
  deckName?: string
  engine?: 'powerpoint' | 'libreoffice' | 'pptx-xml'
  slides: ConvertedPresentationSlide[]
  warnings: string[]
  error?: string
}

/**
 * Tier 1: Windows + Microsoft PowerPoint COM automation.
 * Reads paths strictly via environment variables (CALI_INPUT_PPT, CALI_OUTPUT_DIR).
 * Opens read-only with no editing window, releases COM objects safely, never closes user's open decks.
 */
async function convertViaPowerPointCom(
  inputPath: string,
  deckId: string,
  deckName: string,
  outDir: string,
  onProgress: (p: PresentationImportProgress) => void
): Promise<ConvertPresentationResult> {
  onProgress({ stage: 'Preparing presentation for PowerPoint…', current: 0, total: 1, deckName })

  // Copy source deck to os.tmpdir() so opening it never conflicts with a copy already open in PowerPoint
  const tempDir = join(tmpdir(), `cali-ppt-${deckId}`)
  mkdirSync(tempDir, { recursive: true })
  const tempInputPath = win32.resolve(join(tempDir, `input${extname(inputPath).toLowerCase()}`))
  const nativeOutDir = win32.resolve(outDir)
  const scriptPath = join(tempDir, 'export-ppt.ps1')
  try {
    await fs.copyFile(inputPath, tempInputPath)
  } catch (err) {
    rmSync(tempDir, { recursive: true, force: true })
    return {
      ok: false,
      slides: [],
      warnings: [],
      error: `Failed to copy presentation to temp folder: ${err instanceof Error ? err.message : String(err)}`
    }
  }

  onProgress({ stage: 'Opening in Microsoft PowerPoint…', current: 0, total: 1, deckName })

  const psScript = [
    "$ErrorActionPreference = 'Stop'",
    '$tmpPpt = $env:CALI_INPUT_PPT',
    '$outDir = $env:CALI_OUTPUT_DIR',
    '$maxWidth = [int]$env:CALI_MAX_WIDTH',
    'Unblock-File -LiteralPath $tmpPpt -ErrorAction SilentlyContinue',
    '$ppt = $null',
    '$pres = $null',
    '$launchedByUs = $false',
    'try {',
    '  try {',
    "    $ppt = [Runtime.InteropServices.Marshal]::GetActiveObject('PowerPoint.Application')",
    '  } catch {',
    '    $ppt = New-Object -ComObject PowerPoint.Application',
    '    $launchedByUs = $true',
    '  }',
    '  try { $ppt.DisplayAlerts = 1 } catch {}',
    '  $pres = $ppt.Presentations.Open($tmpPpt, -1, 0, 0)',
    '  $w = [double]$pres.PageSetup.SlideWidth',
    '  $h = [double]$pres.PageSetup.SlideHeight',
    '  $targetW = [int]$maxWidth',
    '  if ($w -gt 0 -and $h -gt 0) { $targetH = [int][Math]::Round($targetW * $h / $w) } else { $targetH = 1080 }',
    '  $total = [int]$pres.Slides.Count',
    '  Write-Output "CALI_TOTAL:$total"',
    '  $notesList = @()',
    '  for ($i = 1; $i -le $total; $i++) {',
    '    $slide = $pres.Slides.Item($i)',
    '    $pad = $i.ToString("000")',
    '    $outPng = Join-Path $outDir "slide-$pad.png"',
    '    $slide.Export($outPng, "PNG", $targetW, $targetH)',
    '    $noteText = ""',
    '    try {',
    '      $notesPage = $slide.NotesPage',
    '      foreach ($shape in $notesPage.Shapes.Placeholders) {',
    '        if ($shape.PlaceholderFormat.Type -eq 2 -and $shape.HasTextFrame -eq -1) {',
    '          $t = $shape.TextFrame.TextRange.Text',
    '          if ($t) { $noteText = $t.Trim() }',
    '        }',
    '      }',
    '    } catch {}',
    '    $notesList += @{ index = $i; notes = $noteText }',
    '    Write-Output "CALI_PROGRESS:$i/$total"',
    '  }',
    '  $notesJson = $notesList | ConvertTo-Json -Compress -Depth 3',
    '  [System.IO.File]::WriteAllText((Join-Path $outDir "notes.json"), $notesJson, [System.Text.Encoding]::UTF8)',
    '} catch {',
    '  [Console]::Error.WriteLine($_.Exception.ToString())',
    '  exit 1',
    '} finally {',
    '  if ($pres -ne $null) {',
    '    try { $pres.Close() } catch {}',
    '    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($pres)',
    '  }',
    '  if ($ppt -ne $null) {',
    '    if ($launchedByUs -eq $true) {',
    '      try { $ppt.Quit() } catch {}',
    '    }',
    '    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt)',
    '  }',
    '  [GC]::Collect()',
    '  [GC]::WaitForPendingFinalizers()',
    '}'
  ].join('\r\n')

  try {
    await fs.writeFile(scriptPath, psScript, 'utf-8')
  } catch (err) {
    rmSync(tempDir, { recursive: true, force: true })
    return {
      ok: false,
      slides: [],
      warnings: [],
      error: `Failed to write PowerPoint export script: ${err instanceof Error ? err.message : String(err)}`
    }
  }

  return new Promise((res) => {
    let total = 1
    let stdoutBuf = ''
    let stderrBuf = ''
    let stdoutRemainder = ''

    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
      {
        env: {
          ...process.env,
          CALI_INPUT_PPT: tempInputPath,
          CALI_OUTPUT_DIR: nativeOutDir,
          CALI_MAX_WIDTH: '1920'
        },
        windowsHide: true
      }
    )
    activeConversionChild = child

    child.stdout.on('data', (chunk) => {
      const str = chunk.toString('utf-8')
      stdoutBuf += str
      stdoutRemainder += str
      const lines = stdoutRemainder.split(/\r?\n/)
      stdoutRemainder = lines.pop() ?? ''
      for (const line of lines) {
        if (line.startsWith('CALI_TOTAL:')) {
          const parsed = parseInt(line.slice('CALI_TOTAL:'.length), 10)
          if (Number.isFinite(parsed) && parsed > 0) total = parsed
          onProgress({ stage: 'Exporting slides via PowerPoint…', current: 0, total, deckName })
        } else if (line.startsWith('CALI_PROGRESS:')) {
          const [curStr, totStr] = line.slice('CALI_PROGRESS:'.length).split('/')
          const cur = parseInt(curStr, 10)
          const tot = parseInt(totStr, 10) || total
          if (Number.isFinite(cur)) {
            onProgress({ stage: 'Exporting slides via PowerPoint…', current: cur, total: tot, deckName })
          }
        }
      }
    })

    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf-8')
    })

    child.on('close', (code) => {
      if (activeConversionChild === child) activeConversionChild = null
      rmSync(tempDir, { recursive: true, force: true })
      if (activeConversionCanceled) {
        res({ ok: false, canceled: true, slides: [], warnings: [] })
        return
      }
      if (code !== 0) {
        const reason = stderrBuf.trim() || stdoutBuf.trim() || `exit code ${code}`
        console.error(`[presentationService] PowerPoint COM failed (code=${code}): ${reason}`)
        res({
          ok: false,
          slides: [],
          warnings: [],
          error: reason
        })
        return
      }

      const notesMap = new Map<number, string>()
      const notesPath = join(outDir, 'notes.json')
      if (existsSync(notesPath)) {
        try {
          const parsed = JSON.parse(readFileSync(notesPath, 'utf-8')) as
            | Array<{ index: number; notes: string }>
            | { index: number; notes: string }
          const arr = Array.isArray(parsed) ? parsed : [parsed]
          arr.forEach((entry) => {
            if (entry && typeof entry.index === 'number' && typeof entry.notes === 'string') {
              notesMap.set(entry.index, entry.notes.trim())
            }
          })
        } catch {
          // Ignore malformed notes JSON
        }
        rmSync(notesPath, { force: true })
      }

      const pngFiles = readdirSync(outDir)
        .filter((f) => /^slide-\d+\.png$/i.test(f))
        .filter((f) => hasValidImageMagicBytes(join(outDir, f)))
        .sort()

      if (pngFiles.length === 0) {
        res({
          ok: false,
          slides: [],
          warnings: [],
          error: 'PowerPoint did not export any valid non-empty PNG slides.'
        })
        return
      }

      const slides: ConvertedPresentationSlide[] = pngFiles.map((file, idx) => {
        const slideIndex = idx + 1
        const note = notesMap.get(slideIndex) || undefined
        return {
          kind: 'image',
          lines: [],
          speakerNotes: note,
          imageData: {
            assetId: `${deckId}-s${String(slideIndex).padStart(3, '0')}`,
            fileName: file,
            relativePath: `${IMPORTED_PRESENTATIONS_DIR}/${deckId}/${file}`,
            mimeType: 'image/png',
            fit: 'contain',
            bgColor: '#000000',
            deckId,
            deckName,
            slideIndex,
            speakerNotes: note
          }
        }
      })

      res({
        ok: true,
        deckId,
        deckName,
        engine: 'powerpoint',
        slides,
        warnings: []
      })
    })
  })
}

/**
 * Tier 2: LibreOffice headless -> temp PDF -> pdftoppm PNGs.
 */
async function convertViaLibreOffice(
  sofficePath: string,
  inputPath: string,
  deckId: string,
  deckName: string,
  outDir: string,
  onProgress: (p: PresentationImportProgress) => void
): Promise<ConvertPresentationResult> {
  const tempPdfDir = join(tmpdir(), `cali-lo-${deckId}`)
  mkdirSync(tempPdfDir, { recursive: true })
  try {
    onProgress({ stage: 'Converting via LibreOffice…', current: 0, total: 2, deckName })
    const loRes = await runExecFile(
      sofficePath,
      ['--headless', '--convert-to', 'pdf', '--outdir', tempPdfDir, inputPath],
      { timeout: 180000 }
    )
    if (activeConversionCanceled) {
      return { ok: false, canceled: true, slides: [], warnings: [] }
    }
    if (loRes.code !== 0) {
      return { ok: false, slides: [], warnings: [], error: loRes.stderr || 'LibreOffice PDF conversion failed.' }
    }

    const pdfFiles = readdirSync(tempPdfDir).filter((f) => f.toLowerCase().endsWith('.pdf'))
    if (pdfFiles.length === 0) {
      return { ok: false, slides: [], warnings: [], error: 'LibreOffice did not produce a PDF.' }
    }
    const pdfPath = join(tempPdfDir, pdfFiles[0])

    const pdftoppm = await detectCommandOnPath('pdftoppm')
    if (!pdftoppm) {
      return {
        ok: false,
        slides: [],
        warnings: [],
        error: 'pdftoppm not found to rasterize LibreOffice PDF.'
      }
    }

    onProgress({ stage: 'Rendering PNG slides…', current: 1, total: 2, deckName })
    const prefix = join(outDir, 'slide')
    const ppmRes = await runExecFile(
      pdftoppm,
      ['-png', '-scale-to-x', '1920', '-scale-to-y', '-1', pdfPath, prefix],
      { timeout: 180000 }
    )
    if (activeConversionCanceled) {
      return { ok: false, canceled: true, slides: [], warnings: [] }
    }
    if (ppmRes.code !== 0) {
      return { ok: false, slides: [], warnings: [], error: ppmRes.stderr || 'pdftoppm failed.' }
    }

    const pngFiles = readdirSync(outDir)
      .filter((f) => f.toLowerCase().endsWith('.png'))
      .filter((f) => hasValidImageMagicBytes(join(outDir, f)))
      .sort()
    if (pngFiles.length === 0) {
      return { ok: false, slides: [], warnings: [], error: 'LibreOffice PDF rasterization produced no valid PNG slides.' }
    }
    const slides: ConvertedPresentationSlide[] = pngFiles.map((file, idx) => ({
      kind: 'image',
      lines: [],
      imageData: {
        assetId: `${deckId}-s${String(idx + 1).padStart(3, '0')}`,
        fileName: file,
        relativePath: `${IMPORTED_PRESENTATIONS_DIR}/${deckId}/${file}`,
        mimeType: 'image/png',
        fit: 'contain',
        bgColor: '#000000',
        deckId,
        deckName,
        slideIndex: idx + 1
      }
    }))

    return { ok: true, deckId, deckName, engine: 'libreoffice', slides, warnings: [] }
  } finally {
    rmSync(tempPdfDir, { recursive: true, force: true })
  }
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function extractXmlParagraphs(xml: string): string[] {
  const paragraphs: string[] = []
  const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) ?? []
  for (const pXml of pMatches) {
    const tMatches = pXml.match(/<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g) ?? []
    const text = tMatches
      .map((t) => decodeXmlEntities(t.replace(/<[^>]+>/g, '')))
      .join('')
      .trim()
    if (text) paragraphs.push(text)
  }
  return paragraphs
}

/**
 * Tier 3: Built-in pure-JS .pptx / .ppsx XML & media extractor via JSZip.
 */
async function convertViaPptxXml(
  inputPath: string,
  deckId: string,
  deckName: string,
  outDir: string,
  onProgress: (p: PresentationImportProgress) => void
): Promise<ConvertPresentationResult> {
  const ext = extname(inputPath).toLowerCase()
  if (['.ppt', '.pps', '.pot', '.odp'].includes(ext)) {
    return {
      ok: false,
      slides: [],
      warnings: [],
      error:
        `Legacy or OpenDocument format "${ext}" requires Microsoft PowerPoint or LibreOffice (free) installed on this PC. Alternatively, re-save the deck as .pptx or export slides as PNG images.`
    }
  }

  const buffer = await fs.readFile(inputPath)
  const zip = await JSZip.loadAsync(buffer)

  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/i.test(f))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/i)?.[1] ?? '0', 10)
      const nb = parseInt(b.match(/slide(\d+)/i)?.[1] ?? '0', 10)
      return na - nb
    })

  if (slideFiles.length === 0) {
    return { ok: false, slides: [], warnings: [], error: 'No slides found inside .pptx archive.' }
  }

  const slides: ConvertedPresentationSlide[] = []
  for (let i = 0; i < slideFiles.length; i++) {
    if (activeConversionCanceled) {
      return { ok: false, canceled: true, slides: [], warnings: [] }
    }
    const slidePath = slideFiles[i]
    const slideNum = i + 1
    onProgress({ stage: 'Extracting .pptx slides…', current: slideNum, total: slideFiles.length, deckName })

    const xml = await zip.file(slidePath)!.async('string')
    const lines = extractXmlParagraphs(xml)

    // Parse slide relationships to locate primary embedded image & speaker notes
    const relsPath = slidePath.replace('ppt/slides/', 'ppt/slides/_rels/') + '.rels'
    let relsXml = ''
    if (zip.file(relsPath)) {
      relsXml = await zip.file(relsPath)!.async('string')
    }

    let speakerNotes: string | undefined
    const notesMatch = relsXml.match(/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/i)
    if (notesMatch) {
      const notesFile = zip.file(`ppt/notesSlides/${notesMatch[1]}`)
      if (notesFile) {
        const notesXml = await notesFile.async('string')
        const noteLines = extractXmlParagraphs(notesXml)
        if (noteLines.length > 0) speakerNotes = noteLines.join('\n')
      }
    }

    const mediaMatches = [...relsXml.matchAll(/Target="\.\.\/media\/([^"]+)"/gi)]
    let extractedImg: SlideImageData | undefined
    for (const m of mediaMatches) {
      const mediaName = m[1]
      const mediaExt = extname(mediaName).toLowerCase()
      // Explicitly skip legacy vector formats Chromium cannot render in <img>
      if (['.emf', '.wmf'].includes(mediaExt)) continue
      if (!isAllowedSlideImageExtension(mediaExt)) continue
      const mediaEntry = zip.file(`ppt/media/${mediaName}`)
      if (!mediaEntry) continue
      const imgBuf = await mediaEntry.async('nodebuffer')
      if (!imgBuf || imgBuf.length === 0) continue
      const outFile = `slide-${String(slideNum).padStart(3, '0')}${mediaExt}`
      const fullOut = join(outDir, outFile)
      await fs.writeFile(fullOut, imgBuf)
      if (!hasValidImageMagicBytes(fullOut)) {
        rmSync(fullOut, { force: true })
        continue
      }
      extractedImg = {
        assetId: `${deckId}-s${String(slideNum).padStart(3, '0')}`,
        fileName: outFile,
        relativePath: `${IMPORTED_PRESENTATIONS_DIR}/${deckId}/${outFile}`,
        mimeType: getSlideImageMimeType(mediaExt),
        fit: 'contain',
        bgColor: '#000000',
        deckId,
        deckName,
        slideIndex: slideNum,
        speakerNotes
      }
      break
    }

    if (extractedImg) {
      slides.push({
        kind: 'image',
        lines: [],
        imageData: extractedImg,
        speakerNotes
      })
    } else {
      slides.push({
        kind: 'lyric',
        lines: lines.length > 0 ? lines : [`Slide ${slideNum}`],
        speakerNotes
      })
    }
  }

  return {
    ok: true,
    deckId,
    deckName,
    engine: 'pptx-xml',
    slides,
    warnings: [
      'Imported using built-in .pptx extractor (PowerPoint/LibreOffice not available). For pixel-perfect slide layouts, install Microsoft PowerPoint or LibreOffice.'
    ]
  }
}

export async function convertPresentationFile(
  inputPath: string,
  onProgress: (p: PresentationImportProgress) => void
): Promise<ConvertPresentationResult> {
  activeConversionCanceled = false
  if (!existsSync(inputPath)) {
    return { ok: false, slides: [], warnings: [], error: 'Selected presentation file does not exist.' }
  }
  const ext = extname(inputPath).toLowerCase()
  if (!isAllowedPresentationExtension(ext)) {
    return {
      ok: false,
      slides: [],
      warnings: [],
      error: `Unsupported file extension "${ext}". Supported: ${ALLOWED_PRESENTATION_EXTENSIONS.join(', ')}.`
    }
  }

  const deckId = `deck-${randomUUID().slice(0, 8)}-${Date.now()}`
  const deckName = basename(inputPath)
  const outDir = join(getImportedPresentationsDir(), deckId)
  mkdirSync(outDir, { recursive: true })

  try {
    const engine = await detectPresentationEngine()
    let powerpointError: string | null = null

    if (engine.powerpoint && process.platform === 'win32') {
      const res = await convertViaPowerPointCom(inputPath, deckId, deckName, outDir, onProgress)
      console.log(
        `[presentationService] engineUsed=${res.engine ?? 'powerpoint-failed'} ok=${res.ok} slides=${res.slides.length} deck="${deckName}"`
      )
      if (res.ok || res.canceled) {
        if (res.canceled) rmSync(outDir, { recursive: true, force: true })
        return res
      }
      powerpointError = res.error ?? 'Unknown PowerPoint COM error'
      console.error(`[presentationService] Falling back from PowerPoint COM: ${powerpointError}`)
    }

    if (engine.libreoffice) {
      const loPath = findLibreOfficePath() ?? (await detectCommandOnPath('soffice'))
      if (loPath) {
        const res = await convertViaLibreOffice(loPath, inputPath, deckId, deckName, outDir, onProgress)
        if (res.ok || res.canceled) {
          if (res.canceled) rmSync(outDir, { recursive: true, force: true })
          if (res.ok && powerpointError) {
            res.warnings = [
              `Fell back to LibreOffice — fonts may shift; PowerPoint error: ${powerpointError}`
            ]
          }
          return res
        }
      }
    }

    const fallback = await convertViaPptxXml(inputPath, deckId, deckName, outDir, onProgress)
    if (!fallback.ok) {
      rmSync(outDir, { recursive: true, force: true })
    } else if (powerpointError) {
      fallback.warnings = [
        `Fell back to built-in .pptx extractor — PowerPoint error: ${powerpointError}`
      ]
    }
    return fallback
  } catch (err) {
    rmSync(outDir, { recursive: true, force: true })
    return {
      ok: false,
      slides: [],
      warnings: [],
      error: err instanceof Error ? err.message : 'Presentation import failed.'
    }
  }
}

/**
 * Deletes unreferenced slide asset files and presentation deck folders strictly inside
 * userData/slide-assets/ and userData/imported-presentations/. Never touches user source files!
 */
export function cleanupUnusedSlideAssets(
  servicePlans: ServicePlan[],
  liveImageRelativePath?: string | null
): void {
  const referencedFiles = new Set<string>()
  const referencedDecks = new Set<string>()

  const markPath = (rel?: string | null): void => {
    if (!rel) return
    const norm = rel.replace(/\\/g, '/').replace(/^\/+/, '')
    referencedFiles.add(norm)
    const parts = norm.split('/')
    if (parts[0] === IMPORTED_PRESENTATIONS_DIR && parts[1]) {
      referencedDecks.add(parts[1])
    }
  }

  markPath(liveImageRelativePath)
  for (const plan of servicePlans) {
    for (const item of plan.items) {
      for (const group of item.groups) {
        for (const slide of group.slides) {
          if (slide.imageData?.relativePath) {
            markPath(slide.imageData.relativePath)
          }
          if (slide.imageData?.deckId) {
            referencedDecks.add(slide.imageData.deckId)
          }
        }
      }
    }
  }

  const assetsDir = join(getUserDataDir(), SLIDE_ASSETS_DIR)
  if (existsSync(assetsDir)) {
    try {
      for (const entry of readdirSync(assetsDir)) {
        const rel = `${SLIDE_ASSETS_DIR}/${entry}`
        if (!referencedFiles.has(rel)) {
          rmSync(join(assetsDir, entry), { force: true })
        }
      }
    } catch {
      // Ignore transient unlink failures
    }
  }

  const decksDir = join(getUserDataDir(), IMPORTED_PRESENTATIONS_DIR)
  if (existsSync(decksDir)) {
    try {
      for (const deck of readdirSync(decksDir)) {
        if (!referencedDecks.has(deck)) {
          rmSync(join(decksDir, deck), { recursive: true, force: true })
        }
      }
    } catch {
      // Ignore transient unlink failures
    }
  }
}
