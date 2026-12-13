import { readFile, writeFile } from 'node:fs/promises'

const releaseTag = process.env.RELEASE_TAG
const gitCommit = process.env.RELEASE_COMMIT
const dryRun = process.argv.includes('--dry-run')

if (!releaseTag) throw new Error('RELEASE_TAG is required')
if (!gitCommit || !/^[a-f0-9]{40}$/i.test(gitCommit)) {
  throw new Error('RELEASE_COMMIT must be the full 40-character Git commit hash')
}

const releaseVersion = releaseTag.replace(/^v/, '')
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(releaseVersion)) {
  throw new Error(`Release tag must contain a semantic version: ${releaseTag}`)
}

const rootManifest = JSON.parse(await readFile('package.json', 'utf8'))
if (
  !Array.isArray(rootManifest.workspaces) ||
  rootManifest.workspaces.some((path) => path.includes('*'))
) {
  throw new Error('Release stamping requires explicit workspace paths in the root package.json')
}

const manifests = ['package.json', ...rootManifest.workspaces.map((path) => `${path}/package.json`)]
for (const path of manifests) {
  const manifest = JSON.parse(await readFile(path, 'utf8'))
  manifest.version = releaseVersion
  manifest.gitCommit = gitCommit
  if (!dryRun) await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`)
}

const lockfile = JSON.parse(await readFile('package-lock.json', 'utf8'))
lockfile.version = releaseVersion
for (const path of ['', ...rootManifest.workspaces]) {
  const entry = lockfile.packages[path]
  if (!entry) throw new Error(`package-lock.json is missing the workspace entry: ${path || 'root'}`)
  entry.version = releaseVersion
}
if (!dryRun) await writeFile('package-lock.json', `${JSON.stringify(lockfile, null, 2)}\n`)

console.log(
  `${dryRun ? 'Would stamp' : 'Stamped'} ${manifests.length} package.json files and package-lock.json with version ${releaseVersion} and commit ${gitCommit}.`,
)
