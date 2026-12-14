import assert from 'node:assert/strict'
import { readdir } from 'node:fs/promises'
import { sep } from 'node:path'

const reference = process.argv[2] ?? '../liquid-glass-react/.output/public'
async function routes(root) {
 const files = (await readdir(root, {recursive:true})).filter(name=>name.endsWith('.html'))
 // TanStack emits tr.html while Vite emits tr/index.html. Both are /tr.
 const values = files.map(name=>('/'+name.split(sep).join('/')).replace(/\/index\.html$/, '').replace(/\.html$/, '') || '/').sort()
 assert.equal(new Set(values).size, values.length, 'Duplicate output route for '+root)
 return values
}
const [actual,expected] = await Promise.all([routes('dist'),routes(reference)])
assert.deepEqual(actual,expected,'Vue and pinned React must expose the same prerendered HTML routes')
console.log('PASS: Vue and React have the same '+actual.length+' prerendered URLs')
