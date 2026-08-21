<script setup lang="ts">
import { computed } from 'vue'
import { formatBytes, getFileKind, KIND_ICON } from '../utils/format'

const props = defineProps<{
  file: File
}>()

const emit = defineEmits<{
  (e: 'remove'): void
}>()

const kind = computed(() => getFileKind(props.file))
const icon = computed(() => KIND_ICON[kind.value])
const sizeText = computed(() => formatBytes(props.file.size))
const ext = computed(() => {
  const name = props.file.name
  return name.includes('.') ? name.split('.').pop()!.toUpperCase() : ''
})
</script>

<template>
  <div class="file-item">
    <div class="file-icon">
      <span class="icon">{{ icon }}</span>
      <span v-if="ext" class="ext">{{ ext }}</span>
    </div>
    <div class="file-meta">
      <p class="file-name">{{ file.name }}</p>
      <p class="file-size">{{ sizeText }}</p>
    </div>
    <button class="file-remove" type="button" aria-label="删除文件" @click="emit('remove')">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 1px 4px rgba(30, 41, 82, 0.06);
}

.file-icon {
  position: relative;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f1f4ff;
  border-radius: 12px;
  font-size: 22px;
}

.file-icon .ext {
  position: absolute;
  bottom: -3px;
  right: -3px;
  max-width: 34px;
  overflow: hidden;
  padding: 1px 4px;
  background: #4f6ef7;
  color: #fff;
  font-size: 8px;
  font-weight: 700;
  line-height: 1.2;
  border-radius: 4px;
  text-transform: uppercase;
  white-space: nowrap;
}

.file-meta {
  flex: 1;
  min-width: 0;
}

.file-name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #1e2952;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-all;
}

.file-size {
  margin: 2px 0 0;
  font-size: 12px;
  color: #8a93b2;
}

.file-remove {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: #f4f5fa;
  color: #8a93b2;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.file-remove:active {
  background: #ffe9e9;
  color: #f0544f;
}
</style>
