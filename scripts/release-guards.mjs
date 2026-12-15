import assert from 'node:assert/strict'

export const project = 'beiyuan324/vitril'
export const registry = 'https://registry.npmjs.org/'
const repository = { type: 'git', url: 'git+https://github.com/' + project + '.git', directory: 'packages/vue' }
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

function validateVersion(version) {
  assert.equal(typeof version, 'string')
  assert.ok(stable.test(version) && version.split('.').every(v => Number.isSafeInteger(Number(v))),
    'Use a stable X.Y.Z version, without a prefix, prerelease, build metadata or leading zeros')
  assert.notEqual(version, '0.0.0', 'Choose an intentional release version')
}

export function packagePolicy({ root, manifest, credits, readme }, allowDev = false) {
  assert.equal(root.private, true, 'The site root must always be private')
  assert.equal(manifest.name, 'vitril')
  assert.equal(manifest.scripts, undefined, 'Install and publish lifecycle scripts are forbidden')
  if (allowDev && manifest.private === true) {
    assert.equal(manifest.version, '0.0.0-dev.0')
    assert.deepEqual(manifest.publishConfig, { access: 'restricted' })
    return 'development'
  }

  assert.equal(manifest.private, false, 'Release blocked: review the private development package and Counter rights first')
  validateVersion(manifest.version)
  assert.deepEqual(manifest.publishConfig, { access: 'public', registry })
  assert.deepEqual(manifest.repository, repository)
  assert.match(credits, /^Counter redistribution review: approved$/m, 'A reviewed Counter grant or replacement is required')
  assert.doesNotMatch(credits, /review: pending|not established|local development package/i)
  assert.doesNotMatch(readme, /development build|do not\s+distribute|licensing review is resolved/i)
  assert.doesNotMatch(manifest.description, /development build/i)
  return 'release'
}

export function verifyTag(pkg, tag) {
  packagePolicy(pkg)
  assert.equal(tag, 'v' + pkg.manifest.version, 'Release tag must equal v + packages/vue/package.json version')
}

// Validate untrusted event text before it can reach git, an output file or a file path.
export function verifyEvent(event, env, pkg, git) {
  assert.equal(env.GITHUB_EVENT_NAME, 'release')
  assert.equal(env.GITHUB_REPOSITORY, project)
  assert.equal(event.repository.full_name, project)
  assert.equal(event.repository.id, 1495830634)
  assert.equal(event.action, 'published')
  assert.equal(event.release.draft, false)
  assert.equal(event.release.prerelease, false)
  const tag = event.release.tag_name
  verifyTag(pkg, tag)
  assert.equal(env.GITHUB_REF, 'refs/tags/' + tag)
  const sha = env.GITHUB_SHA
  assert.match(sha, /^[a-f0-9]{40}$/)
  assert.equal(git('rev-parse', '--verify', 'HEAD'), sha)
  assert.equal(git('rev-parse', '--verify', env.GITHUB_REF + '^{commit}'), sha, 'Tag changed since the event')
  // Comparing to an explicit remote-tracking ref also accepts reviewed older commits on main.
  git('merge-base', '--is-ancestor', sha, 'refs/remotes/origin/main')
}

export function publishEnabled(value) {
  // GitHub expression string equality is case-insensitive; use strict JavaScript equality.
  return value === 'true'
}
