import assert from 'node:assert/strict'
import {
  classifyEntryCode,
  formatCheckInCode,
  formatLoginCode,
  isValidEntryCode,
  normalizeEntryCode,
} from './entryCode.mjs'

assert.equal(normalizeEntryCode('eab0-ef00-7k2m'), 'EABO-EFOO-7K2M')
assert.equal(normalizeEntryCode('EABC-EFGH-7K2M'), 'EABC-EFGH-7K2M')
assert.equal(normalizeEntryCode('EABC-EFGH'), 'EABC-EFGH')
assert.equal(normalizeEntryCode(null), '')
assert.equal(formatCheckInCode('c1235678'), 'C123-5678')
assert.equal(formatCheckInCode('C123-0456'), 'C123-0456')
assert.equal(formatLoginCode('l1234567'), 'L123-4567')
assert.equal(formatLoginCode('L000-1234'), 'L000-1234')
assert.equal(isValidEntryCode('EABC-EFGH'), true)
assert.equal(isValidEntryCode('EABC-EFGH-7K2M'), true)
assert.equal(normalizeEntryCode('c1235678'), 'C123-5678')
assert.equal(normalizeEntryCode('l1234567'), 'L123-4567')
assert.equal(isValidEntryCode('C123-5678'), true)
assert.equal(isValidEntryCode('L123-4567'), true)
assert.equal(isValidEntryCode('ABCD-EFGH'), false)
assert.equal(classifyEntryCode('EABC-EFGH-7K2M'), 'election')
assert.equal(classifyEntryCode('C123-5678'), 'check-in')
assert.equal(classifyEntryCode('L123-4567'), 'login')
assert.equal(classifyEntryCode('ABCD-EFGH'), null)

process.stdout.write('Typed code formatting and validation checks passed.\n')
