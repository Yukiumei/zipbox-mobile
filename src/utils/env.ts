/** 运行环境检测与能力探测 */

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

/** 是否在微信内置浏览器中 */
export const isWeChat = /MicroMessenger/i.test(ua)

/** 是否为 iOS 设备 */
export const isIOS =
  /iPhone|iPad|iPod/i.test(ua) ||
  (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** 是否为 Android 设备 */
export const isAndroid = /Android/i.test(ua)

/** 是否支持通过 Web Share API 分享文件 */
export function canShareFile(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean }
  if (typeof nav.share !== 'function' || typeof nav.canShare !== 'function') return false
  try {
    return nav.canShare({ files: [file] })
  } catch {
    return false
  }
}

/** 触发浏览器下载（iOS/微信内可能受限，由调用方处理提示） */
export function triggerDownload(url: string, filename: string): void {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
