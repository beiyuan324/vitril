// Ship a single, standalone Node ESM module in both the registry and the
// npm subpath. Generation-only helpers are private to the repository.
import { readFileSync } from 'node:fs'

export const publicLayers = readFileSync(new URL('./reka-layer.mjs', import.meta.url), 'utf8')
  .replace(/^export function (verifiedReka|repairLayer|repairScrollLock)\(/gm, 'function $1(')
