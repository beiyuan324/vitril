import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'

/** Fingerprint the exact static site, consistently across local OSes. */
export async function fingerprintBuild(root) {
 const files = []
 async function visit(dir, parent = '') {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
   const source = join(dir, entry.name)
   const relative = parent ? parent + '/' + entry.name : entry.name
   if (entry.isDirectory()) await visit(source, relative)
   else if (entry.isFile()) files.push({ source, relative })
   else throw new Error('Unexpected non-regular file in production build: ' + relative)
  }
 }
 await visit(root)
 if (!files.some(file => file.relative === 'index.html')) throw new Error('Build index.html is missing; run npm run build first.')
 files.sort((a, b) => a.relative < b.relative ? -1 : a.relative > b.relative ? 1 : 0)
 const build = createHash('sha256')
 for (const { source, relative } of files) {
  const before = await stat(source)
  const content = createHash('sha256')
  for await (const chunk of createReadStream(source)) content.update(chunk)
  const after = await stat(source)
  if (after.size !== before.size || after.mtimeMs !== before.mtimeMs)
   throw new Error('Build changed during test preparation; do not rebuild while running tests.')
  build.update(JSON.stringify([relative, content.digest('hex')]) + '\n')
 }
 return build.digest('hex')
}
