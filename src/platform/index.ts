import type { Platform } from './types'
import { androidPlatform } from './android'
import { electronPlatform } from './electron'
import { webPlatform } from './web'

declare global { interface Window { ingun?: any; Capacitor?: any } }

export const platform: Platform = window.ingun
  ? electronPlatform(window.ingun)
  : window.Capacitor?.isNativePlatform?.() ? androidPlatform() : webPlatform()
export type * from './types'
