import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, lstatSync, readFileSync } from 'node:fs'
import { publishEnabled, verifyEvent, verifyTag } from './release-guards.mjs'

const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(path))
const pkg = {
  root: json('package.json'), manifest: json('packages/vue/package.json'),
  credits: read('packages/vue/credits.txt'), readme: read('packages/vue/README.md'),
}
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const [mode, ...extra] = process.argv.slice(2)
assert.equal(extra.length, 0)
if (mode !== '--event' && mode !== '--artifact') {
  verifyTag(pkg, mode)
  console.log('PASS: local release policy and version only; no GitHub event or npm account was checked')
} else {
  const env = process.env
  verifyEvent(json(env.GITHUB_EVENT_PATH), env, pkg, git)
  git('diff', '--exit-code', 'HEAD', '--', 'package.json', 'packages/vue/package.json',
    'packages/vue/README.md', 'packages/vue/credits.txt')
  console.log('PASS: published stable release, version, tag SHA, main ancestry and package policy')
  if (mode === '--artifact') {
    const path = 'packages/vitril-' + pkg.manifest.version + '.tgz'
    assert.ok(lstatSync(path).isFile())
    const packed = JSON.parse(execFileSync('tar', ['-xOzf', path, 'package/package.json'], { encoding: 'utf8' }))
    assert.deepEqual(packed, pkg.manifest, 'The tested tarball must contain the committed package manifest')
    const sha256 = createHash('sha256').update(readFileSync(path)).digest('hex')
    assert.equal(sha256, env.TESTED_SHA256, 'The tarball changed after the installation test')
    const enabled = publishEnabled(env.RELEASE_ENABLED)
    console.log('Tested artifact:', path, 'SHA-256:', sha256)
    if (!enabled) console.log('::notice::No artifact upload or npm publication: VITRIL_NPM_RELEASE_ENABLED is not exactly true.')
    appendFileSync(env.GITHUB_OUTPUT, 'path=' + path + '\nsha256=' + sha256 + '\nenabled=' + enabled + '\n')
  }
}
