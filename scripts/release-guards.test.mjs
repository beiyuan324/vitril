import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { packagePolicy, project, publishEnabled, registry, verifyEvent, verifyTag } from './release-guards.mjs'

const read = path => readFileSync(path, 'utf8')
const pkg = {
  root: JSON.parse(read('package.json')), manifest: JSON.parse(read('packages/vue/package.json')),
  credits: read('packages/vue/credits.txt'), readme: read('packages/vue/README.md'),
}

// Synthetic inputs only. These fixtures do not create tags, release events or registry writes.
function example() {
  const manifest = {
    name: 'vitril', version: '1.2.3', private: false, description: 'Vue 3 components.',
    repository: { type: 'git', url: 'git+https://github.com/beiyuan324/vitril.git', directory: 'packages/vue' },
    publishConfig: { access: 'public', registry: 'https://registry.npmjs.org/' },
  }
  return {
    candidate: { root: { private: true }, manifest, credits: 'Counter redistribution review: approved', readme: 'Vitril' },
    event: {
      action: 'published', repository: { full_name: 'beiyuan324/vitril', id: 1495830634 },
      release: { tag_name: 'v1.2.3', draft: false, prerelease: false },
    },
    env: { GITHUB_EVENT_NAME: 'release', GITHUB_REPOSITORY: project, GITHUB_REF: 'refs/tags/v1.2.3', GITHUB_SHA: 'a'.repeat(40) },
  }
}

test('committed package follows exactly one policy; development never qualifies for a tag', () => {
  const policy = packagePolicy(pkg, true)
  if (policy === 'development') assert.throws(() => verifyTag(pkg, 'v' + pkg.manifest.version))
  else verifyTag(pkg, 'v' + pkg.manifest.version)
})

test('only the explicit, case-sensitive repository opt-in enables publication', () => {
  assert.equal(publishEnabled('true'), true)
  for (const value of [undefined, '', 'false', '1', true, 'TRUE', ' true ', 'yes']) assert.equal(publishEnabled(value), false)
})

test('stable package requires reviewed notices, root privacy, pinned repository and registry', () => {
  const { candidate } = example()
  assert.equal(candidate.manifest.publishConfig.registry, registry)
  verifyTag(candidate, 'v1.2.3')
  for (const patch of [
    { private: true }, { private: undefined }, { name: '@scope/vitril' }, { repository: {} },
    { publishConfig: { access: 'public', registry: 'https://example.org/' } },
    { publishConfig: { ...candidate.manifest.publishConfig, tag: 'beta' } },
    { scripts: { prepare: 'do-not-run' } }, { description: 'Local development build.' },
  ]) {
    assert.throws(() => verifyTag({ ...candidate, manifest: { ...candidate.manifest, ...patch } }, 'v1.2.3'))
  }
  for (const patch of [
    { root: { private: false } }, { credits: 'Counter redistribution review: pending' },
    { credits: candidate.credits + '\nThe exact grant is not established.' }, { readme: 'Do not\ndistribute' },
  ]) assert.throws(() => verifyTag({ ...candidate, ...patch }, 'v1.2.3'))
  for (const version of ['0.0.0', '1.2.3-beta', '1.2.3+build', '01.0.0', '1.2', '1.2.3\n', '1.2.9007199254740992']) {
    const invalid = { ...candidate, manifest: { ...candidate.manifest, version } }
    assert.throws(() => verifyTag(invalid, 'v' + version), version)
  }
})

test('the published tag, workflow SHA and main ancestry are all checked', () => {
  const { env, event, candidate } = example()
  const calls = []
  verifyEvent(event, env, candidate, (...args) => { calls.push(args); return env.GITHUB_SHA })
  assert.deepEqual(calls, [
    ['rev-parse', '--verify', 'HEAD'], ['rev-parse', '--verify', 'refs/tags/v1.2.3^{commit}'],
    ['merge-base', '--is-ancestor', env.GITHUB_SHA, 'refs/remotes/origin/main'],
  ])
  for (const failure of [0, 1, 2]) {
    let call = 0
    assert.throws(() => verifyEvent(event, env, candidate, () => {
      if (call++ !== failure) return env.GITHUB_SHA
      if (failure === 2) throw new Error('not on main')
      return 'b'.repeat(40)
    }))
  }
})

test('wrong projects, drafts, prereleases, tag pushes, malformed refs and mismatched versions stop before git', () => {
  const { env, event, candidate } = example()
  let calls = 0
  const git = () => { calls++; return env.GITHUB_SHA }
  for (const patch of [
    { action: 'created' }, { repository: { ...event.repository, id: 1 } },
    { repository: { ...event.repository, full_name: 'someone/vitril' } },
    ...[{ draft: true }, { prerelease: true }, { draft: undefined }, { tag_name: 'v1.2.4' },
      { tag_name: 'v1.2.3-rc.1' }, { tag_name: 'v1.2.3\npath=other' }]
      .map(change => ({ release: { ...event.release, ...change } })),
  ]) assert.throws(() => verifyEvent({ ...event, ...patch }, env, candidate, git))
  for (const patch of [
    { GITHUB_EVENT_NAME: 'pull_request' }, { GITHUB_EVENT_NAME: 'push' }, { GITHUB_REPOSITORY: 'fork/vitril' },
    { GITHUB_REF: 'refs/heads/main' }, { GITHUB_SHA: 'HEAD' },
  ]) assert.throws(() => verifyEvent(event, { ...env, ...patch }, candidate, git))
  assert.equal(calls, 0)
})
