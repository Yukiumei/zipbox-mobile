import JSZip from 'jszip'
import { uniqueEntryName } from './format'

export interface ZipProgress {
  /** 0-100 的整体进度 */
  percent: number
  /** 已完成字节数 */
  loadedBytes: number
  /** 总字节数 */
  totalBytes: number
}

/**
 * 使用 JSZip 在本地生成 ZIP 文件，全程不上传服务器。
 * 进度按各文件字节数加权：已完成文件计全量，当前文件按 percent 折算。
 * @param files 待打包文件列表
 * @param onProgress 进度回调
 */
export async function createZip(
  files: File[],
  onProgress: (progress: ZipProgress) => void
): Promise<Blob> {
  const zip = new JSZip()
  const usedNames = new Set<string>()
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0)
  // zip 内部文件名 -> 原始大小，用于按字节加权计算整体进度
  const sizeByName = new Map<string, number>()

  for (const file of files) {
    const entryName = uniqueEntryName(file.name, usedNames)
    sizeByName.set(entryName, file.size)
    zip.file(entryName, file)
  }

  let completedBytes = 0
  let currentEntry: string | null = null

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
      mimeType: 'application/zip'
    },
    (metadata) => {
      const name = metadata.currentFile
      // 处理条目切换：上一个条目视为已完成
      if (currentEntry !== null && name !== currentEntry) {
        completedBytes += sizeByName.get(currentEntry) ?? 0
      }
      currentEntry = name

      let loadedBytes: number
      if (name === null) {
        // 无具体条目（收尾阶段），按已完成字节兜底
        loadedBytes = completedBytes
      } else {
        const entrySize = sizeByName.get(name) ?? 0
        loadedBytes = completedBytes + (entrySize * metadata.percent) / 100
      }

      const percent = totalBytes > 0 ? Math.min(99, (loadedBytes / totalBytes) * 100) : 99
      onProgress({
        percent: Math.round(percent),
        loadedBytes: Math.round(loadedBytes),
        totalBytes
      })
    }
  )

  onProgress({ percent: 100, loadedBytes: totalBytes, totalBytes })
  return blob
}
