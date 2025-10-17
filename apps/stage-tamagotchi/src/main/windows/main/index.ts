import type { BrowserWindowConstructorOptions, Rectangle } from 'electron'

import { dirname, join, resolve } from 'node:path'
import { env } from 'node:process'
import { fileURLToPath } from 'node:url'

import { is } from '@electron-toolkit/utils'
import { defu } from 'defu'
import { BrowserWindow, ipcMain, shell } from 'electron'
import { isMacOS } from 'std-env'

import icon from '../../../../resources/icon.png?asset'

import { baseUrl, getElectronMainDirname, load } from '../../libs/electron/location'
import { transparentWindowConfig } from '../shared'
import { createConfig } from '../shared/persistence'
import { setupMainWindowElectronInvokes } from './rpc/index.electron'

interface AppConfig {
  windows?: Array<Pick<BrowserWindowConstructorOptions, 'title' | 'x' | 'y' | 'width' | 'height'> & { tag: string }>
}

export async function setupMainWindow(params: {
  settingsWindow: () => Promise<BrowserWindow>
}) {
  const {
    setup: setupConfig,
    get: getConfig,
    update: updateConfig,
  } = createConfig<AppConfig>('app', 'config.json', { default: { windows: [] } })

  setupConfig()

  const mainWindowConfig = getConfig()?.windows?.find(w => w.title === 'AIRI' && w.tag === 'main')

  const window = new BrowserWindow({
    title: 'AIRI',
    width: mainWindowConfig?.width ?? 450.0,
    height: mainWindowConfig?.height ?? 600.0,
    x: mainWindowConfig?.x,
    y: mainWindowConfig?.y,
    show: false,
    icon,
    webPreferences: {
      preload: join(dirname(fileURLToPath(import.meta.url)), '../preload/index.mjs'),
      sandbox: false,
    },
    ...transparentWindowConfig(),
  })

  // In development mode, open devtools by default
  if (is.dev || env.MAIN_APP_DEBUG || env.APP_DEBUG) {
    try {
      window.webContents.openDevTools({ mode: 'detach' })
    }
    catch (err) {
      console.info(err)
      // Keep silent or use console.info/warn if needed; no-console rule restricts log usage
    }
  }

  function handleNewBounds(newBounds: Rectangle) {
    const config = getConfig()!
    if (!config.windows || !Array.isArray(config.windows)) {
      config.windows = []
    }

    const existingConfigIndex = config.windows.findIndex(w => w.title === 'AIRI' && w.tag === 'main')

    if (existingConfigIndex === -1) {
      config.windows.push({
        title: 'AIRI',
        tag: 'main',
        x: newBounds.x,
        y: newBounds.y,
        width: newBounds.width,
        height: newBounds.height,
      })
    }
    else {
      const updated = defu(config.windows[existingConfigIndex], { title: 'AIRI', tag: 'main' })

      updated.x = newBounds.x
      updated.y = newBounds.y
      updated.width = newBounds.width
      updated.height = newBounds.height

      config.windows[existingConfigIndex] = updated
    }

    updateConfig(config)
  }

  window.on('resize', () => handleNewBounds(window.getBounds()))
  window.on('move', () => handleNewBounds(window.getBounds()))

  window.setAlwaysOnTop(true)
  if (isMacOS) {
    window.setWindowButtonVisibility(false)
  }

  window.on('ready-to-show', () => window!.show())
  window.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Handle window movement from renderer (if you keep this IPC for pixel-drag via JS)
  ipcMain.on('move-window', (_event, { deltaX, deltaY }) => {
    const [currentX, currentY] = window.getPosition()
    window.setPosition(currentX + deltaX, currentY + deltaY)
  })

  await load(window, baseUrl(resolve(getElectronMainDirname(), '..', 'renderer')))

  setupMainWindowElectronInvokes({ window, settingsWindow: params.settingsWindow })

  return window
}
