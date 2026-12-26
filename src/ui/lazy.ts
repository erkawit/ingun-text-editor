import { signal } from '@preact/signals'
import type { ComponentType } from 'preact'
/** The terminal is large and not available everywhere, so it is loaded on first use. */
export const lazyTerminal = signal<ComponentType | null>(null)
