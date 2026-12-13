import { readFile, writeFile } from 'node:fs/promises'

const runNumber = process.env.CI_RUN_NUMBER
if (!runNumber || !/^\d+$/.test(runNumber)) {
  throw new Error('CI_RUN_NUMBER must be a positive integer')
}

const rootManifest = JSON.parse(await readFile('package.json', 'utf8'))
const baseVersion = String(rootManifest.version ?? '').replace(/-build-\d+$/, '')
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(baseVersion)) {
  throw new Error(`Root package version is not a valid semantic version: ${rootManifest.version}`)
}

const version = `${baseVersion}-build-${runNumber}`
if (
  !Array.isArray(rootManifest.workspaces) ||
  rootManifest.workspaces.some((path) => path.includes('*'))
) {
  throw new Error('Build stamping requires explicit workspace paths in the root package.json')
}

const manifests = ['package.json', ...rootManifest.workspaces.map((path) => `${path}/package.json`)]
for (const path of manifests) {
  const manifest = JSON.parse(await readFile(path, 'utf8'))
  manifest.version = version
  await writeFile(path, `${JSON.stringify(manifest, null, 2)}\n`)
}

const lockfile = JSON.parse(await readFile('package-lock.json', 'utf8'))
lockfile.version = version
for (const path of ['', ...rootManifest.workspaces]) {
  const entry = lockfile.packages[path]
  if (!entry) throw new Error(`package-lock.json is missing the workspace entry: ${path || 'root'}`)
  entry.version = version
}
await writeFile('package-lock.json', `${JSON.stringify(lockfile, null, 2)}\n`)

console.log(
  `Stamped ${manifests.length} package manifests and package-lock.json with version ${version}.`,
)
