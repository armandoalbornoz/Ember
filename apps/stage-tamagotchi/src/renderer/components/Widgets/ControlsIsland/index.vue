<script setup lang="ts">
import { HearingConfigDialog } from '@proj-airi/stage-ui/components'
import { useSettingsAudioDevice } from '@proj-airi/stage-ui/stores/settings'
import { defineInvoke } from '@unbird/eventa'
import { createContext } from '@unbird/eventa/adapters/electron/renderer'
import { useDark, useToggle } from '@vueuse/core'
import { storeToRefs } from 'pinia'

import ControlButton from './ControlButton.vue'
import ControlButtonTooltip from './ControlButtonTooltip.vue'

import { electronOpenSettings } from '../../../../shared/eventa'

const isDark = useDark({ disableTransition: false })
const toggleDark = useToggle(isDark)

const settingsAudioDeviceStore = useSettingsAudioDevice()
const { enabled: isAudioEnabled } = storeToRefs(settingsAudioDeviceStore)

const { context } = createContext(window.electron.ipcRenderer)
const openSettings = defineInvoke(context, electronOpenSettings)

/**
 * Start dragging the window when button is pressed
 */
let isDragging = false
let startX = 0
let startY = 0

function startDragging(event: MouseEvent) {
  isDragging = true
  startX = event.screenX
  startY = event.screenY

  // Prevent default to avoid button click behavior
  event.preventDefault()

  // Add listeners for dragging
  window.addEventListener('mousemove', onDrag)
  window.addEventListener('mouseup', stopDragging)
}

function onDrag(event: MouseEvent) {
  if (!isDragging)
    return

  const deltaX = event.screenX - startX
  const deltaY = event.screenY - startY

  // Tell Electron to move the window
  window.electron.ipcRenderer.send('move-window', { deltaX, deltaY })

  startX = event.screenX
  startY = event.screenY
}

function stopDragging() {
  isDragging = false
  window.removeEventListener('mousemove', onDrag)
  window.removeEventListener('mouseup', stopDragging)
}
</script>

<template>
  <div fixed bottom-2 right-2 style="z-index: 100;">
    <div flex flex-col gap-1>
      <ControlButtonTooltip>
        <ControlButton @click="openSettings">
          <div i-solar:settings-minimalistic-outline size-5 text="neutral-800 dark:neutral-300" />
        </ControlButton>

        <template #tooltip>
          Open settings
        </template>
      </ControlButtonTooltip>

      <ControlButtonTooltip>
        <HearingConfigDialog>
          <ControlButton>
            <Transition name="fade" mode="out-in">
              <div v-if="isAudioEnabled" i-ph:microphone size-5 text="neutral-800 dark:neutral-300" />
              <div v-else i-ph:microphone-slash size-5 text="neutral-800 dark:neutral-300" />
            </Transition>
          </ControlButton>
        </HearingConfigDialog>

        <template #tooltip>
          Open hearing controls
        </template>
      </ControlButtonTooltip>

      <ControlButtonTooltip>
        <ControlButton cursor-move @mousedown="startDragging">
          <div i-ph:arrows-out-cardinal size-5 text="neutral-800 dark:neutral-300" />
        </ControlButton>

        <template #tooltip>
          Hold and drag to move window
        </template>
      </ControlButtonTooltip>

      <ControlButtonTooltip>
        <ControlButton @click="toggleDark">
          <Transition name="fade" mode="out-in">
            <div v-if="isDark" i-solar:moon-outline size-5 text="neutral-800 dark:neutral-300" />
            <div v-else i-solar:sun-2-outline size-5 text="neutral-800 dark:neutral-300" />
          </Transition>
        </ControlButton>

        <template #tooltip>
          {{ isDark ? 'Switch to light mode' : 'Switch to dark mode' }}
        </template>
      </ControlButtonTooltip>
    </div>
  </div>
</template>
