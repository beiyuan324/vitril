import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'

const npm = process.env.npm_execpath
if (!npm) throw Error('Run this check with npm run test:selfcheck.')
const steps = [
 ['typecheck'], ['build'], ['test:static'], ['test'],
 ['build:demo'], ['test:offline'], ['test:touch'], ['test:fallback'], ['test:carousel'],
 ['test:cloud:report'], ['test:android:gate'], ['test:android:dry'], ['test:android:runner','--','--browser'],
]
const output = resolve('.visual/selfcheck/offline.html')
mkdirSync(resolve('.visual/selfcheck'), {recursive:true})
const env = {...process.env, LIQUID_OFFLINE_OUTPUT:output}
for (const args of steps) {
 console.log('\n== npm run ' + args.join(' ') + ' ==')
 const child = spawnSync(process.execPath, [npm, 'run', ...args], {stdio:'inherit', env})
 if (child.error) throw child.error
 if (child.status !== 0) process.exit(child.status || 1)
}
console.log('\nPASS: code, production routes, core interactions, offline fallback, and simulated touch.')
console.log('Software performance, exact React parity, and physical Android are separate checks.')
