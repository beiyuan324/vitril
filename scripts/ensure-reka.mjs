// All source, Vite and distribution entry points must use the same verified
// bridge, even after a fresh npm ci --ignore-scripts. Never edit node_modules.
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

execFileSync(process.execPath, [fileURLToPath(new URL('./reka-bridge.mjs', import.meta.url)), '--ensure'], {
  stdio: 'inherit',
})
