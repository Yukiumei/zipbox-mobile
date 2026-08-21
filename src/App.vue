<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import FileItem from './components/FileItem.vue'
import { createZip, type ZipProgress } from './utils/zip'
import { createSevenZip } from './utils/sevenZip'
import { formatBytes, sanitizeZipName } from './utils/format'
import { canShareFile, isIOS, isWeChat, triggerDownload } from './utils/env'

/** PRD 性能限制：单次最大 100MB、最多 50 个文件 */
const MAX_FILES = 50
const MAX_TOTAL_BYTES = 100 * 1024 * 1024

type Stage = 'idle' | 'packing' | 'done'
type ArchiveFormat = 'zip' | '7z'

const stage = ref<Stage>('idle')
const format = ref<ArchiveFormat>('zip')
const files = ref<File[]>([])
const zipName = ref('archive')
const progress = ref<ZipProgress>({ percent: 0, loadedBytes: 0, totalBytes: 0 })
const result = ref<{ blob: Blob; url: string; name: string; size: number } | null>(null)

const toast = ref('')
let toastTimer: ReturnType<typeof setTimeout> | undefined
const fileInput = ref<HTMLInputElement>()

const totalSize = computed(() => files.value.reduce((sum, file) => sum + file.size, 0))
const totalSizeText = computed(() => formatBytes(totalSize.value))
const canPack = computed(() => files.value.length > 0 && stage.value === 'idle')

function showToast(message: string): void {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2600)
}

/** 打包中拦截关闭页面，避免生成中断 */
function handleBeforeUnload(event: BeforeUnloadEvent): void {
  if (stage.value === 'packing') {
    event.preventDefault()
    event.returnValue = ''
  }
}

onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload))

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  if (result.value) URL.revokeObjectURL(result.value.url)
})

function pickFiles(): void {
  fileInput.value?.click()
}

function handleFileChange(event: Event): void {
  const input = event.target as HTMLInputElement
  const picked = Array.from(input.files ?? [])
  input.value = ''
  if (picked.length) addFiles(picked)
}

function addFiles(picked: File[]): void {
  let total = totalSize.value
  let rejectedByCount = 0
  let rejectedBySize = 0
  const accepted: File[] = []

  for (const file of picked) {
    if (files.value.length + accepted.length >= MAX_FILES) {
      rejectedByCount++
      continue
    }
    if (total + file.size > MAX_TOTAL_BYTES) {
      rejectedBySize++
      continue
    }
    accepted.push(file)
    total += file.size
  }

  if (accepted.length) files.value.push(...accepted)
  if (rejectedByCount) showToast(`最多添加 ${MAX_FILES} 个文件，有 ${rejectedByCount} 个未加入`)
  else if (rejectedBySize) showToast('总大小不能超过 100MB，部分文件未加入')
}

function removeFile(index: number): void {
  files.value.splice(index, 1)
}

function clearAll(): void {
  files.value = []
}

async function startPack(): Promise<void> {
  if (!canPack.value) return
  const name = sanitizeZipName(zipName.value)
  zipName.value = name
  stage.value = 'packing'
  progress.value = { percent: 0, loadedBytes: 0, totalBytes: totalSize.value }

  try {
    const blob =
      format.value === '7z'
        ? await createSevenZip(files.value)
        : await createZip(files.value, (p) => {
            progress.value = p
          })
    if (result.value) URL.revokeObjectURL(result.value.url)
    result.value = {
      blob,
      url: URL.createObjectURL(blob),
      name: `${name}.${format.value}`,
      size: blob.size
    }
    stage.value = 'done'
  } catch (error) {
    console.error('[ZipBox] 打包失败:', error)
    stage.value = 'idle'
    showToast('打包失败，请重试')
  }
}

function saveFile(): void {
  if (!result.value) return
  triggerDownload(result.value.url, result.value.name)
  if (isWeChat) {
    showToast('如无法保存，请点击右上角，选择浏览器打开')
  } else if (isIOS) {
    showToast('若未弹出下载，请在 Safari 中打开本页重试')
  }
}

async function shareFile(): Promise<void> {
  if (!result.value) return
  const mime = format.value === '7z' ? 'application/x-7z-compressed' : 'application/zip'
  const file = new File([result.value.blob], result.value.name, { type: mime })
  if (!canShareFile(file)) {
    showToast('当前环境不支持直接分享，请先保存文件')
    return
  }
  try {
    await navigator.share({ files: [file], title: result.value.name })
  } catch (error) {
    if ((error as Error).name !== 'AbortError') showToast('分享失败，请重试')
  }
}

function packAgain(): void {
  if (result.value) {
    URL.revokeObjectURL(result.value.url)
    result.value = null
  }
  progress.value = { percent: 0, loadedBytes: 0, totalBytes: 0 }
  stage.value = 'idle'
}
</script>

<template>
  <div class="page">
    <!-- 顶部品牌区 -->
    <header class="header">
      <div class="brand">
        <div class="logo" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="26" height="26">
            <rect x="6" y="14" width="52" height="40" rx="8" fill="#fff" />
            <path d="M6 22c0-4.4 3.6-8 8-8h36c4.4 0 8 3.6 8 8v2H6v-2z" fill="#dfe5ff" />
            <rect x="26" y="22" width="12" height="4" rx="2" fill="#4f6ef7" opacity="0.9" />
            <rect x="26" y="30" width="12" height="4" rx="2" fill="#4f6ef7" opacity="0.6" />
            <rect x="26" y="38" width="12" height="8" rx="2" fill="#ffd166" />
            <rect x="30" y="41" width="4" height="3" rx="1" fill="#3b55d9" />
          </svg>
        </div>
        <span class="brand-name">ZipBox</span>
      </div>
      <div class="hero">
        <h1>手机文件打包工具</h1>
        <p>无需电脑，手机直接生成 ZIP</p>
      </div>
    </header>

    <!-- 微信环境提示 -->
    <div v-if="isWeChat" class="wechat-tip">
      当前处于微信环境，若无法下载或分享，请点击右上角选择「在浏览器打开」
    </div>

    <main class="content">
      <!-- 打包进行中 -->
      <section v-if="stage === 'packing'" class="card packing-card">
        <div class="packing-icon" aria-hidden="true">📦</div>
        <h2 class="packing-title">正在生成 {{ format === '7z' ? '7Z' : 'ZIP' }}</h2>
        <div class="progress-track">
          <div
            class="progress-bar"
            :class="{ indeterminate: format === '7z' }"
            :style="format === '7z' ? undefined : { width: progress.percent + '%' }"
          ></div>
        </div>
        <p class="packing-percent">{{ format === '7z' ? '…' : `${progress.percent}%` }}</p>
        <p class="packing-detail">
          共 {{ files.length }} 个文件 · {{ totalSizeText }}
        </p>
        <p v-if="format === '7z'" class="packing-detail">7Z 压缩在后台线程进行，大文件需多等一会儿</p>
        <p class="packing-warning">请不要关闭页面</p>
      </section>

      <!-- 打包完成 -->
      <section v-else-if="stage === 'done' && result" class="card done-card">
        <div class="done-icon" aria-hidden="true">✅</div>
        <h2 class="done-title">打包完成！</h2>
        <div class="done-info">
          <div class="done-row">
            <span class="done-label">文件</span>
            <span class="done-value">{{ result.name }}</span>
          </div>
          <div class="done-row">
            <span class="done-label">大小</span>
            <span class="done-value">{{ formatBytes(result.size) }}</span>
          </div>
        </div>
        <div class="done-actions">
          <button class="btn btn-primary" type="button" @click="saveFile">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16" />
            </svg>
            保存文件
          </button>
          <button class="btn btn-outline" type="button" @click="shareFile">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="6" cy="12" r="2.5" /><circle cx="17" cy="6" r="2.5" /><circle cx="17" cy="18" r="2.5" />
              <path d="M8.2 10.9l6.6-3.8M8.2 13.1l6.6 3.8" />
            </svg>
            分享文件
          </button>
        </div>
        <button class="btn-link" type="button" @click="packAgain">再打包一次</button>
      </section>

      <!-- 默认：选择文件 + 配置 + 打包 -->
      <template v-else>
        <!-- 添加文件 -->
        <input
          ref="fileInput"
          class="file-input-hidden"
          type="file"
          multiple
          @change="handleFileChange"
        />
        <button class="add-btn" type="button" @click="pickFiles">
          <span class="add-icon" aria-hidden="true">＋</span>
          <span class="add-text">
            <strong>添加文件</strong>
            <small>图片 / PDF / Word / Excel / TXT 等</small>
          </span>
        </button>

        <!-- 文件列表 -->
        <section v-if="files.length" class="card list-card">
          <div class="list-header">
            <h2 class="list-title">
              文件列表
              <span class="list-count">{{ files.length }} 个 · {{ totalSizeText }}</span>
            </h2>
            <button class="btn-link danger" type="button" @click="clearAll">清空全部</button>
          </div>
          <TransitionGroup name="list" tag="div" class="list-body">
            <FileItem
              v-for="(file, index) in files"
              :key="`${file.name}-${file.size}-${index}`"
              :file="file"
              @remove="removeFile(index)"
            />
          </TransitionGroup>
        </section>

        <!-- ZIP 配置 -->
        <section class="card config-card">
          <label class="config-field">
            <span class="config-label">压缩包名称</span>
            <span class="config-input-wrap">
              <input
                v-model="zipName"
                class="config-input"
                type="text"
                placeholder="archive"
                maxlength="60"
                :disabled="stage !== 'idle'"
              />
              <span class="config-suffix">{{ format === 'zip' ? '.zip' : '.7z' }}</span>
            </span>
          </label>
          <div class="config-field">
            <span class="config-label">压缩格式</span>
            <div class="format-options">
              <button
                class="format-chip"
                type="button"
                :class="{ active: format === 'zip' }"
                @click="format = 'zip'"
              >
                ZIP
              </button>
              <button
                class="format-chip"
                type="button"
                :class="{ active: format === '7z' }"
                @click="format = '7z'"
              >
                7Z
              </button>
            </div>
          </div>
        </section>

        <!-- 开始打包 -->
        <button class="btn btn-primary btn-pack" type="button" :disabled="!canPack" @click="startPack">
          开始打包<span v-if="files.length">（{{ files.length }} 个文件）</span>
        </button>
      </template>

      <!-- 隐私说明 -->
      <footer class="privacy">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
        </svg>
        <span>您的文件仅在手机本地处理，不会上传到服务器</span>
      </footer>
    </main>

    <!-- 轻提示 -->
    <Transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.page {
  min-height: 100vh;
  min-height: 100dvh;
  max-width: 480px;
  margin: 0 auto;
  padding: 20px 16px calc(32px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
}

/* ===== 头部 ===== */
.header {
  text-align: center;
  padding: 8px 0 20px;
}

.brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 18px;
}

.logo {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--primary), var(--primary-dark));
  box-shadow: 0 4px 12px rgba(79, 110, 247, 0.35);
}

.brand-name {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: var(--text-main);
}

.hero h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 800;
}

.hero p {
  margin: 6px 0 0;
  font-size: 14px;
  color: var(--text-sub);
}

/* ===== 微信提示 ===== */
.wechat-tip {
  margin-bottom: 12px;
  padding: 10px 12px;
  background: #fff7e6;
  border: 1px solid #ffe1a8;
  border-radius: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: #a06a00;
}

.content {
  flex: 1;
}

/* ===== 添加文件按钮 ===== */
.add-btn {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 16px;
  border: 2px dashed #c3cdf7;
  border-radius: var(--radius);
  background: var(--primary-light);
  cursor: pointer;
  transition: border-color 0.2s, background 0.2s;
}

.add-btn:active {
  background: #e2e8ff;
  border-color: var(--primary);
}

.add-icon {
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--primary);
  color: #fff;
  font-size: 24px;
  font-weight: 600;
}

.add-text {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
}

.add-text strong {
  font-size: 16px;
  color: var(--primary-dark);
}

.add-text small {
  font-size: 12px;
  color: var(--text-sub);
}

.file-input-hidden {
  display: none;
}

/* ===== 卡片通用 ===== */
.card {
  margin-top: 14px;
  padding: 16px;
  background: var(--card);
  border-radius: var(--radius);
  box-shadow: 0 2px 10px rgba(30, 41, 82, 0.05);
}

/* ===== 文件列表 ===== */
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.list-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}

.list-count {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--text-sub);
}

.list-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.list-enter-active,
.list-leave-active {
  transition: all 0.25s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}

.btn-link {
  border: none;
  background: none;
  padding: 4px 6px;
  font-size: 13px;
  color: var(--primary);
  cursor: pointer;
}

.btn-link.danger {
  color: var(--danger);
}

/* ===== 配置区 ===== */
.config-field {
  display: block;
}

.config-field + .config-field {
  margin-top: 14px;
}

.config-label {
  display: block;
  font-size: 13px;
  color: var(--text-sub);
  margin-bottom: 6px;
}

.config-input-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  background: #f4f5fa;
  border-radius: 12px;
}

.config-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  padding: 12px 0;
  font-size: 15px;
  color: var(--text-main);
}

.config-suffix {
  font-size: 14px;
  color: var(--text-sub);
}

.format-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.format-chip {
  padding: 6px 12px;
  border: none;
  border-radius: 999px;
  font-size: 12px;
  background: #eef0f8;
  color: var(--text-main);
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.format-chip.active {
  background: var(--primary);
  color: #fff;
  font-weight: 600;
}

/* ===== 按钮 ===== */
.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  border: none;
  border-radius: 14px;
  padding: 15px 16px;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s, transform 0.1s;
}

.btn:active {
  transform: scale(0.98);
}

.btn-primary {
  background: linear-gradient(135deg, var(--primary), var(--primary-dark));
  color: #fff;
  box-shadow: 0 6px 16px rgba(79, 110, 247, 0.35);
}

.btn-primary:disabled {
  background: #c6cdea;
  box-shadow: none;
  cursor: not-allowed;
}

.btn-outline {
  background: #fff;
  border: 1.5px solid var(--primary);
  color: var(--primary);
}

.btn-pack {
  margin-top: 18px;
}

/* ===== 打包中 ===== */
.packing-card {
  text-align: center;
  padding: 32px 20px;
}

.packing-icon {
  font-size: 44px;
  animation: bounce 1.2s ease-in-out infinite;
}

@keyframes bounce {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

.packing-title {
  margin: 12px 0 18px;
  font-size: 18px;
}

.progress-track {
  height: 10px;
  background: #eef0f8;
  border-radius: 999px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--primary), #7b93ff);
  border-radius: 999px;
  transition: width 0.2s ease;
}

.progress-bar.indeterminate {
  width: 40%;
  animation: slide 1.2s ease-in-out infinite;
}

@keyframes slide {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(250%); }
}

.packing-percent {
  margin: 12px 0 4px;
  font-size: 26px;
  font-weight: 800;
  color: var(--primary);
}

.packing-detail {
  margin: 0;
  font-size: 12px;
  color: var(--text-sub);
}

.packing-warning {
  margin: 16px 0 0;
  font-size: 12px;
  color: #d97706;
}

/* ===== 完成 ===== */
.done-card {
  text-align: center;
  padding: 28px 20px;
}

.done-icon {
  font-size: 44px;
}

.done-title {
  margin: 10px 0 16px;
  font-size: 20px;
}

.done-info {
  background: #f7f8fd;
  border-radius: 12px;
  padding: 4px 14px;
  text-align: left;
}

.done-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 10px 0;
}

.done-row + .done-row {
  border-top: 1px solid #eceef7;
}

.done-label {
  flex-shrink: 0;
  font-size: 13px;
  color: var(--text-sub);
}

.done-value {
  font-size: 14px;
  font-weight: 600;
  word-break: break-all;
  text-align: right;
}

.done-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 18px;
}

.done-card .btn-link {
  margin-top: 12px;
}

/* ===== 隐私说明 ===== */
.privacy {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 24px;
  font-size: 12px;
  color: var(--text-sub);
}

/* ===== Toast ===== */
.toast {
  position: fixed;
  left: 50%;
  bottom: calc(48px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  max-width: calc(100vw - 48px);
  padding: 10px 18px;
  background: rgba(30, 41, 82, 0.88);
  color: #fff;
  font-size: 13px;
  line-height: 1.5;
  border-radius: 999px;
  text-align: center;
  z-index: 100;
  pointer-events: none;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 12px);
}
</style>
