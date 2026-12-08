<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import type { Demo } from '../demos/types'

const props = defineProps<{ demo: Demo; title?: string }>()
const stage = ref<HTMLElement>()
const logs = ref<string[]>([])
let cleanup: (() => void) | undefined

function start() {
  cleanup?.()
  logs.value = []
  if (!stage.value) return
  // The library owns this box's DOM, so Vue never renders into it.
  stage.value.innerHTML = props.demo.html
  cleanup = props.demo.setup(stage.value, (message) => {
    logs.value = [...logs.value, message].slice(-5)
  }) || undefined
}

onMounted(start)
onBeforeUnmount(() => cleanup?.())
</script>

<template>
  <div class="demo">
    <div class="demo-bar">
      <span class="demo-title">{{ title ?? 'Live demo' }}</span>
      <button class="demo-reset" type="button" @click="start">Reset</button>
    </div>
    <div ref="stage" class="demo-stage" />
    <div class="demo-log" :class="{ empty: !logs.length }">
      <div v-if="!logs.length">Events will show up here.</div>
      <div v-for="(line, i) in logs" :key="i">› {{ line }}</div>
    </div>
  </div>
</template>
