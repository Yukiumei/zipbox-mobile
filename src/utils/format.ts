/** 文件大小格式化为可读字符串 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0B'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index++
  }
  const fixed = value >= 100 || index === 0 ? 0 : value >= 10 ? 1 : 2
  return `${value.toFixed(fixed)}${units[index]}`
}

/** 根据文件名/类型返回分类，用于图标与展示 */
export type FileKind = 'image' | 'pdf' | 'word' | 'excel' | 'ppt' | 'text' | 'audio' | 'video' | 'archive' | 'other'

const KIND_EXT_MAP: Record<FileKind, string[]> = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'svg', 'tiff'],
  pdf: ['pdf'],
  word: ['doc', 'docx'],
  excel: ['xls', 'xlsx', 'csv'],
  ppt: ['ppt', 'pptx'],
  text: ['txt', 'md', 'log', 'json', 'xml', 'html', 'css', 'js', 'ts'],
  audio: ['mp3', 'wav', 'aac', 'flac', 'm4a', 'ogg'],
  video: ['mp4', 'mov', 'avi', 'mkv', 'webm'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz'],
  other: []
}

export function getFileKind(file: { name: string; type?: string }): FileKind {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : ''
  for (const kind of Object.keys(KIND_EXT_MAP) as FileKind[]) {
    if (KIND_EXT_MAP[kind].includes(ext)) return kind
  }
  const mime = file.type ?? ''
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('audio/')) return 'audio'
  if (mime.startsWith('video/')) return 'video'
  return 'other'
}

/** 文件分类对应的展示图标（emoji，保证跨平台零依赖渲染） */
export const KIND_ICON: Record<FileKind, string> = {
  image: '🖼️',
  pdf: '📕',
  word: '📘',
  excel: '📗',
  ppt: '📙',
  text: '📄',
  audio: '🎵',
  video: '🎬',
  archive: '🗜️',
  other: '📎'
}

/** 去除 .zip 后缀并清理非法文件名字符 */
export function sanitizeZipName(raw: string): string {
  const base = raw.trim().replace(/\.(zip|7z)$/i, '')
  const cleaned = base.replace(/[\\/:*?"<>|]/g, '_').trim()
  return cleaned || 'archive'
}

/** 生成压缩包内部唯一文件名，重名时追加 " (n)" 后缀 */
export function uniqueEntryName(name: string, used: Set<string>): string {
  if (!used.has(name)) {
    used.add(name)
    return name
  }
  const dotIndex = name.lastIndexOf('.')
  const base = dotIndex > 0 ? name.slice(0, dotIndex) : name
  const ext = dotIndex > 0 ? name.slice(dotIndex) : ''
  let index = 1
  let candidate = `${base} (${index})${ext}`
  while (used.has(candidate)) {
    index++
    candidate = `${base} (${index})${ext}`
  }
  used.add(candidate)
  return candidate
}
