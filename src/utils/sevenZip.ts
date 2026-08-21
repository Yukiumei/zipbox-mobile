import { Archive, ArchiveCompression, ArchiveFormat } from 'libarchive.js'
import { uniqueEntryName } from './format'

/**
 * 7Z 打包：基于 libarchive 的 WASM 版本，在 Web Worker 中执行，
 * 全程本地处理、不上传服务器。
 *
 * libarchive 的写入 API 不提供逐字节进度回调（压缩在 worker 内同步完成），
 * 因此 7z 打包在 UI 上以不确定进度条呈现。
 */

let initialized = false

function ensureInit(): void {
  if (initialized) return
  Archive.init({
    workerUrl: `${import.meta.env.BASE_URL}libarchive/worker-bundle.js`
  })
  initialized = true
}

/**
 * 生成 7z 压缩包。
 * @param files 待打包文件列表
 * @returns 7z 文件 Blob（File 继承自 Blob，可直接用于下载/分享）
 */
export async function createSevenZip(files: File[]): Promise<Blob> {
  ensureInit()

  const usedNames = new Set<string>()
  const entries = files.map((file) => ({
    file,
    pathname: uniqueEntryName(file.name, usedNames)
  }))

  // 库的 ArchiveEntryFile 类型定义有误（递归引用自身），运行时接受 File，此处整体断言绕过
  const output = await Archive.write({
    files: entries,
    outputFileName: 'archive.7z',
    compression: ArchiveCompression.LZMA,
    format: ArchiveFormat.SEVEN_ZIP,
    passphrase: null
  } as unknown as Parameters<typeof Archive.write>[0])

  return new Blob([output], { type: 'application/x-7z-compressed' })
}
