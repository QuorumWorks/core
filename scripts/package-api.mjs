import { cp, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const apiDirectory = resolve(scriptDirectory, '../api')
const outputDirectory = resolve(apiDirectory, 'dist/migrations')
const migrationsDirectory = resolve(scriptDirectory, '../migrations')

await rm(outputDirectory, { recursive: true, force: true })
await mkdir(outputDirectory, { recursive: true })
await cp(migrationsDirectory, outputDirectory, {
  recursive: true,
  filter: (source) => /\.sql$/i.test(source),
})
