import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parse } from '@vue/compiler-sfc'

const checkOnly = process.argv.includes('--check')
const fileRoot = path.join(process.cwd(), 'site', 'src')
const files = collectVueFiles(fileRoot)

if (checkOnly) {
  checkFormattingPipeline()
  assertNoInlineMultilineTags()
} else {
  runOxfmt('--write')
  let changed = 0
  for (const file of files) changed += normalizeFile(file)
  if (changed) runOxfmt('--write')
  for (const file of files) normalizeFile(file)
  for (const file of files) {
    compactClosingTags(file)
    trimTrailingWhitespace(file)
  }
  assertNoInlineMultilineTags()
}

function collectVueFiles(directory) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...collectVueFiles(fullPath))
    else if (entry.isFile() && entry.name.endsWith('.vue')) files.push(fullPath)
  }
  return files
}

function runOxfmt(mode, targetFiles = files) {
  const oxfmtEntry = path.join(process.cwd(), 'node_modules', 'oxfmt', 'bin', 'oxfmt')
  const result = spawnSync(process.execPath, [oxfmtEntry, mode, ...targetFiles], {
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}

function checkFormattingPipeline() {
  const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), 'quorumworks-vue-format-'))
  copyFileSync(path.join(process.cwd(), '.oxfmtrc.json'), path.join(temporaryRoot, '.oxfmtrc.json'))
  const temporaryFiles = files.map((file) => {
    const copy = path.join(temporaryRoot, path.relative(fileRoot, file))
    mkdirSync(path.dirname(copy), { recursive: true })
    copyFileSync(file, copy)
    return copy
  })
  try {
    runOxfmt('--write', temporaryFiles)
    for (const file of temporaryFiles) normalizeFile(file)
    runOxfmt('--write', temporaryFiles)
    for (const file of temporaryFiles) {
      normalizeFile(file)
      compactClosingTags(file)
      trimTrailingWhitespace(file)
    }
    const differences = files.filter(
      (file, index) => readFileSync(file, 'utf8') !== readFileSync(temporaryFiles[index], 'utf8'),
    )
    if (differences.length) {
      throw new Error(
        `Vue formatting issues found:\n${differences.map((file) => path.relative(process.cwd(), file)).join('\n')}`,
      )
    }
  } finally {
    rmSync(temporaryRoot, { recursive: true, force: true })
  }
}

function trimTrailingWhitespace(file) {
  const source = readFileSync(file, 'utf8')
  const output = source.replace(/[ \t]+(?=\r?$)/gm, '')
  if (output !== source) writeFileSync(file, output)
}

function findOpeningTagEnd(source, start) {
  let quote = ''
  for (let index = start; index < source.length; index++) {
    const character = source[index]
    if (quote) {
      if (character === quote && source[index - 1] !== '\\') quote = ''
    } else if (character === '"' || character === "'" || character === '`') {
      quote = character
    } else if (character === '>') {
      return index
    }
  }
  return -1
}

function collectLayoutEdits(node, source, edits) {
  if (!node || typeof node !== 'object') return
  if (node.type === 1 && node.children?.length && node.loc) {
    const openingEnd = findOpeningTagEnd(source, node.loc.start.offset)
    const firstChildStart = node.children[0].loc?.start.offset
    const lastChildEnd = node.children[node.children.length - 1].loc?.end.offset
    if (
      openingEnd >= 0 &&
      typeof firstChildStart === 'number' &&
      typeof lastChildEnd === 'number'
    ) {
      const openingTag = source.slice(node.loc.start.offset, openingEnd + 1)
      const openingIsMultiline = openingTag.includes('\n')
      const onlyTextChild = node.children.length === 1 && node.children[0].type === 2
      if (openingIsMultiline && onlyTextChild) {
        const text = source.slice(firstChildStart, lastChildEnd).trim()
        if (text && !text.includes('\n')) {
          const lineStart = source.lastIndexOf('\n', node.loc.start.offset - 1) + 1
          const elementIndent = source.slice(lineStart, node.loc.start.offset)
          edits.push({
            start: firstChildStart,
            end: lastChildEnd,
            replacement: `\n${elementIndent}  ${text}\n${elementIndent}`,
          })
        }
      } else if (openingIsMultiline) {
        const afterOpeningTag = source.slice(openingEnd + 1, firstChildStart)
        if (!afterOpeningTag.includes('\n'))
          edits.push({ start: openingEnd + 1, end: firstChildStart })

        if (
          openingIsMultiline ||
          source.slice(node.loc.start.offset, lastChildEnd).includes('\n')
        ) {
          const closingStart = source.lastIndexOf(`</${node.tag}`, node.loc.end.offset)
          if (
            closingStart >= lastChildEnd &&
            !source.slice(lastChildEnd, closingStart).includes('\n')
          ) {
            edits.push({ start: lastChildEnd, end: closingStart })
          }
        }
      }
    }
  }
  const children = node.children ?? []
  for (const child of children) collectLayoutEdits(child, source, edits)
}

function getLayoutEdits(source, filename) {
  const { descriptor, errors } = parse(source, { filename })
  if (errors.length)
    throw new Error(`${filename}: ${errors.map((error) => error.message).join('; ')}`)
  const edits = []
  if (descriptor.template?.ast) collectLayoutEdits(descriptor.template.ast, source, edits)
  return [...new Map(edits.map((edit) => [`${edit.start}:${edit.end}`, edit])).values()]
}

function normalizeFile(file) {
  const source = readFileSync(file, 'utf8')
  const edits = getLayoutEdits(source, file)
  if (!edits.length) return 0
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  let output = source
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    output = output.slice(0, edit.start) + (edit.replacement ?? newline) + output.slice(edit.end)
  }
  writeFileSync(file, output)
  return edits.length
}

function compactClosingTags(file) {
  const source = readFileSync(file, 'utf8')
  const output = source.replace(/(<\/[A-Za-z][\w:.-]*)[ \t]*\r?\n[ \t]*>/g, '$1>')
  if (output !== source) writeFileSync(file, output)
}

function assertNoInlineMultilineTags() {
  const violations = []
  const brokenClosingTag = /<\/[A-Za-z][\w:.-]*[ \t]*\r?\n[ \t]*>/
  const inlineAngleContent = /^[ \t]*>\S[^\r\n]*<\/[A-Za-z][\w:.-]*[ \t]*$/m
  const inlineChildTag = /^[ \t]*></m
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    if (
      brokenClosingTag.test(source) ||
      inlineAngleContent.test(source) ||
      inlineChildTag.test(source)
    ) {
      violations.push(path.relative(process.cwd(), file))
    }
  }
  if (violations.length)
    throw new Error(
      `Vue tags need a separate content line after multiline attributes:\n${violations.join('\n')}`,
    )
}
