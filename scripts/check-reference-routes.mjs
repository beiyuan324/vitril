import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { sep } from 'node:path'

const reference = process.argv[2] ?? '../liquid-glass-react/.output/public'
async function routes(root) {
 const files = (await readdir(root, {recursive:true})).filter(name=>name.endsWith('.html'))
 // TanStack emits tr.html while Vite emits tr/index.html. Both are /tr.
 const values = files.map(name=>('/'+name.split(sep).join('/')).replace(/\/index\.html$/, '').replace(/\.html$/, '') || '/').sort()
 assert.equal(new Set(values).size, values.length, 'Duplicate output route for '+root)
 return values
}
// CI compares the pinned, built React URL list without executing another repository.
const frozen = reference === '--frozen'
const expected = frozen
 ? JSON.parse(await readFile('scripts/fixtures/react-routes.json','utf8')).routes
 : await routes(reference)
if(frozen)assert.equal(expected.length,58)
const actual = await routes('dist')
assert.deepEqual(actual,expected,'Vue and pinned React must expose the same prerendered HTML routes')
console.log('PASS: Vue matches '+(frozen?'frozen ':'')+'React reference: '+actual.length+' prerendered URLs')
