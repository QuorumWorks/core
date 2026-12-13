import { computed, ref, type Ref } from 'vue'
import { api } from '../../../api'
import { parseCsv } from '../../../csv'
import { parseXlsx } from '../../../spreadsheet'
import type {
  HomeownerImportDialogModel,
  HomeownerProperty,
  ImportChange,
  ImportFieldChange,
  ImportPreviewRow,
} from './types'

type ImportSummary = {
  imported: number
  updated: number
  unchanged: number
  skippedDuplicates: number
}

export function useHomeownerImport(
  properties: Ref<HomeownerProperty[]>,
  electionId: () => string | undefined,
  onImported: (summary: ImportSummary) => Promise<void>,
) {
  const open = ref(false)
  const importing = ref(false)
  const fileName = ref('')
  const headers = ref<string[]>([])
  const rawHeaders = ref<string[]>([])
  const rows = ref<string[][]>([])
  const previewRowLimit = ref(10)
  const error = ref('')
  const addressColumn = ref(-1)
  const mailingAddressColumn = ref(-1)
  const ownerNameColumn = ref(-1)
  const emailColumn = ref(-1)
  const phoneColumn = ref(-1)
  const standingColumn = ref(-1)
  const standingMeaning = ref<'positive' | 'negative' | 'range'>('positive')
  const standingRangeMin = ref('')
  const standingRangeMax = ref('')
  const isXlsxFile = computed(() => /\.xlsx$/i.test(fileName.value))
  const propertyCount = computed(() => properties.value.length)
  const columnChoices = computed(() => [
    { title: 'Do not map this field', value: -1 },
    ...headers.value.map((header, index) => ({
      title: header || `Column ${index + 1}`,
      value: index,
    })),
  ])
  const standingMeanings: HomeownerImportDialogModel['standingMeanings'] = [
    { title: 'Values mean the owner is in good standing', value: 'positive' },
    { title: 'Values indicate delinquency or a voting block', value: 'negative' },
    { title: 'Numbers within a range mean good standing', value: 'range' },
  ]

  const mappedRows = computed<ImportPreviewRow[]>(() =>
    rows.value.map((row, index) => {
      const address = addressColumn.value >= 0 ? (row[addressColumn.value] ?? '').trim() : ''
      const mailingAddress =
        mailingAddressColumn.value >= 0 ? (row[mailingAddressColumn.value] ?? '').trim() : ''
      const ownerName = ownerNameColumn.value >= 0 ? (row[ownerNameColumn.value] ?? '').trim() : ''
      const rawData = makeRawImportData(rawHeaders.value, row)
      const emails = emailColumn.value >= 0 ? parseEmailAddresses(row[emailColumn.value] ?? '') : []
      const phoneNumbers =
        phoneColumn.value >= 0 ? parsePhoneNumbers(row[phoneColumn.value] ?? '') : []
      const rawStanding = standingColumn.value >= 0 ? (row[standingColumn.value] ?? '') : ''
      const normalizedStanding = rawStanding.trim()
      let goodStanding: boolean | null = true
      if (standingColumn.value >= 0) {
        if (standingMeaning.value === 'range') {
          const numericValue = Number(normalizedStanding.replace(/,/g, ''))
          goodStanding =
            normalizedStanding !== '' &&
            Number.isFinite(numericValue) &&
            numericValue >= Number(standingRangeMin.value) &&
            numericValue <= Number(standingRangeMax.value)
        } else if (!normalizedStanding) goodStanding = true
        else {
          const parsed = parseStandingValue(normalizedStanding)
          goodStanding =
            parsed === null ? null : standingMeaning.value === 'positive' ? parsed : !parsed
        }
      }
      return {
        line: index + 2,
        address,
        mailingAddress,
        ownerName,
        rawData,
        emails,
        phoneNumbers,
        rawStanding,
        goodStanding,
      }
    }),
  )
  const invalidRows = computed(() =>
    mappedRows.value.filter(
      (row) =>
        !row.address ||
        row.address.length > 255 ||
        row.mailingAddress.length > 500 ||
        row.ownerName.length > 255 ||
        Object.keys(row.rawData).length > 200 ||
        Object.keys(row.rawData).some((key) => !key.trim() || key.length > 255) ||
        Object.values(row.rawData).some((value) => value.length > 10000) ||
        JSON.stringify(row.rawData).length > 50000 ||
        row.goodStanding === null ||
        row.emails.length > 20 ||
        row.emails.some((email) => email.length > 320) ||
        row.phoneNumbers.length > 20 ||
        row.phoneNumbers.some((phone) => phone.length > 64),
    ),
  )
  const changes = computed<ImportChange[]>(() => {
    const invalidLines = new Set(invalidRows.value.map((row) => row.line))
    const existingByAddress = new Map(
      properties.value.map((property) => [normalizeAddress(property.address), property]),
    )
    const seen = new Set<string>()
    const result: ImportChange[] = []
    for (const row of mappedRows.value) {
      const key = normalizeAddress(row.address)
      if (!key || invalidLines.has(row.line) || seen.has(key)) continue
      seen.add(key)
      const existing = existingByAddress.get(key)
      const fields: ImportFieldChange[] = []
      if (!existing) {
        fields.push({ field: 'Address', current: '—', imported: row.address })
        if (mailingAddressColumn.value >= 0 && row.mailingAddress)
          fields.push({
            field: 'Mailing address',
            current: 'Same as property',
            imported: row.mailingAddress,
          })
        fields.push({ field: 'Raw import row', current: '—', imported: 'Save source columns' })
        if (ownerNameColumn.value >= 0 && row.ownerName)
          fields.push({ field: 'Homeowner name', current: '—', imported: row.ownerName })
        const inGoodStanding = standingColumn.value >= 0 ? row.goodStanding === true : true
        fields.push({
          field: 'Good standing',
          current: '—',
          imported: inGoodStanding ? 'Good standing' : 'Blocked',
          ...(standingColumn.value >= 0 ? { originalValue: row.rawStanding } : {}),
        })
        if (emailColumn.value >= 0 && row.emails.length)
          fields.push({ field: 'Email addresses', current: '—', imported: row.emails.join(', ') })
        if (phoneColumn.value >= 0 && row.phoneNumbers.length)
          fields.push({
            field: 'Phone numbers',
            current: '—',
            imported: row.phoneNumbers.join(', '),
          })
        result.push({ line: row.line, address: row.address, action: 'Create', changes: fields })
        continue
      }
      if (existing.address !== row.address)
        fields.push({ field: 'Address', current: existing.address, imported: row.address })
      if (
        mailingAddressColumn.value >= 0 &&
        (existing.mailing_address ?? '') !== row.mailingAddress
      ) {
        fields.push({
          field: 'Mailing address',
          current: existing.mailing_address || 'Same as property',
          imported: row.mailingAddress || 'Same as property',
        })
      }
      const rawDataJson = JSON.stringify(row.rawData)
      if ((existing.raw_import_data ?? '') !== rawDataJson)
        fields.push({
          field: 'Raw import row',
          current: existing.raw_import_data ? 'Saved' : 'Not saved',
          imported: 'Save source columns',
        })
      if (ownerNameColumn.value >= 0 && (existing.owner_name ?? '') !== row.ownerName)
        fields.push({
          field: 'Homeowner name',
          current: existing.owner_name || '—',
          imported: row.ownerName || '—',
        })
      if (
        standingColumn.value >= 0 &&
        Boolean(existing.in_good_standing) !== (row.goodStanding === true)
      ) {
        fields.push({
          field: 'Good standing',
          current: existing.in_good_standing ? 'Good standing' : 'Blocked',
          imported: row.goodStanding ? 'Good standing' : 'Blocked',
          originalValue: row.rawStanding,
        })
      }
      const currentEmails = storedContacts(existing.emails)
      const currentPhones = storedContacts(existing.phone_numbers)
      if (emailColumn.value >= 0 && !sameContacts(currentEmails, row.emails, 'email')) {
        fields.push({
          field: 'Email addresses',
          current: contactValuesText(currentEmails),
          imported: contactValuesText(row.emails),
        })
      }
      if (phoneColumn.value >= 0 && !sameContacts(currentPhones, row.phoneNumbers, 'phone')) {
        fields.push({
          field: 'Phone numbers',
          current: contactValuesText(currentPhones),
          imported: contactValuesText(row.phoneNumbers),
        })
      }
      if (fields.length)
        result.push({ line: row.line, address: row.address, action: 'Update', changes: fields })
    }
    return result
  })
  const csvPreviewRows = computed(() => changes.value.slice(0, previewRowLimit.value))
  const invalidColumnMapping = computed(() => {
    const requiredColumns = [addressColumn.value, standingColumn.value].filter(
      (column) => column >= 0,
    )
    const contactColumns = [emailColumn.value, phoneColumn.value].filter((column) => column >= 0)
    return (
      (requiredColumns.length === 2 && requiredColumns[0] === requiredColumns[1]) ||
      requiredColumns.some((column) => contactColumns.includes(column))
    )
  })
  const validStandingRange = computed(() => {
    const min = Number(standingRangeMin.value)
    const max = Number(standingRangeMax.value)
    return (
      standingColumn.value < 0 ||
      standingMeaning.value !== 'range' ||
      (standingRangeMin.value.trim() !== '' &&
        standingRangeMax.value.trim() !== '' &&
        Number.isFinite(min) &&
        Number.isFinite(max) &&
        min <= max)
    )
  })
  const duplicatePreviewCount = computed(() => {
    const seen = new Set<string>()
    let duplicates = 0
    for (const row of mappedRows.value) {
      if (!row.address) continue
      const key = normalizeAddress(row.address)
      if (seen.has(key)) duplicates++
      else seen.add(key)
    }
    return duplicates
  })
  const canImport = computed(
    () =>
      addressColumn.value >= 0 &&
      !invalidColumnMapping.value &&
      validStandingRange.value &&
      rows.value.length > 0 &&
      rows.value.length <= 5000 &&
      invalidRows.value.length === 0,
  )
  const canApplyImport = computed(() => canImport.value && changes.value.length > 0)

  const model: HomeownerImportDialogModel = {
    open,
    importing,
    fileName,
    headers,
    rows,
    previewRowLimit,
    error,
    isXlsxFile,
    columnChoices,
    addressColumn,
    mailingAddressColumn,
    ownerNameColumn,
    emailColumn,
    phoneColumn,
    standingColumn,
    standingMeaning,
    standingRangeMin,
    standingRangeMax,
    standingMeanings,
    invalidCsvRows: invalidRows,
    importChanges: changes,
    csvPreviewRows,
    invalidColumnMapping,
    validStandingRange,
    duplicatePreviewCount,
    canApplyImport,
    propertyCount,
    originalStandingValue,
  }

  async function selectFile(file: File) {
    open.value = false
    fileName.value = file.name
    error.value = ''
    headers.value = []
    rawHeaders.value = []
    rows.value = []
    addressColumn.value = -1
    mailingAddressColumn.value = -1
    ownerNameColumn.value = -1
    standingColumn.value = -1
    emailColumn.value = -1
    phoneColumn.value = -1
    standingMeaning.value = 'positive'
    standingRangeMin.value = ''
    standingRangeMax.value = ''
    if (file.size > 10 * 1024 * 1024) {
      error.value = 'The file must be 10 MB or smaller.'
      open.value = true
      return
    }
    try {
      const extension = file.name.toLowerCase().split('.').pop()
      if (extension !== 'csv' && extension !== 'xlsx')
        throw new Error('Choose a .csv or .xlsx file.')
      const parsedRows = extension === 'xlsx' ? await parseXlsx(file) : parseCsv(await file.text())
      const [headerRow, ...dataRows] = parsedRows
      if (!headerRow?.some((header) => header.trim()))
        throw new Error('The first row must contain at least one column header.')
      rawHeaders.value = [...headerRow]
      headers.value = headerRow.map((header) => header.trim())
      rows.value = dataRows.filter((row) => row.some((value) => value.trim()))
      addressColumn.value = headers.value.findIndex((header) =>
        /^(property\s+)?(street\s+)?address$/i.test(header.trim()),
      )
      mailingAddressColumn.value = headers.value.findIndex((header) =>
        /\bmailing\s+address\b/i.test(header.trim()),
      )
      ownerNameColumn.value = headers.value.findIndex((header) =>
        /^(homeowner|owner|resident)?\s*(full\s+)?name$/i.test(header.trim()),
      )
      standingColumn.value = headers.value.findIndex((header) =>
        /^(in\s+)?good\s+standing$|^(voting\s+)?eligible$/i.test(header.trim()),
      )
      emailColumn.value = headers.value.findIndex((header) =>
        /\b(e-?mails?|email addresses?)\b/i.test(header),
      )
      phoneColumn.value = headers.value.findIndex((header) =>
        /\b(phones?|telephone|mobile|cell)\b/i.test(header),
      )
      if (!rows.value.length) error.value = 'The file has a header row but no homeowner rows.'
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not read this file.'
    }
    open.value = true
  }

  async function applyImport() {
    const id = electionId()
    if (!id || !canApplyImport.value) return
    importing.value = true
    error.value = ''
    try {
      const summary = await api<ImportSummary>(`/elections/${id}/properties/import`, {
        method: 'POST',
        body: JSON.stringify({
          updateExisting: true,
          mappedFields: {
            goodStanding: standingColumn.value >= 0,
            ownerName: ownerNameColumn.value >= 0,
            mailingAddress: mailingAddressColumn.value >= 0,
            emails: emailColumn.value >= 0,
            phoneNumbers: phoneColumn.value >= 0,
          },
          rows: mappedRows.value.map((row) => ({
            address: row.address,
            mailingAddress: row.mailingAddress,
            ownerName: row.ownerName,
            inGoodStanding: row.goodStanding === true,
            emails: row.emails,
            phoneNumbers: row.phoneNumbers,
            rawData: row.rawData,
          })),
        }),
      })
      open.value = false
      await onImported(summary)
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not apply this import.'
    } finally {
      importing.value = false
    }
  }

  return { model, selectFile, applyImport }
}

function normalizeAddress(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}
function makeRawImportData(headers: string[], row: string[]): Record<string, string> {
  const occurrences = new Map<string, number>()
  const data: Record<string, string> = {}
  headers.forEach((header, index) => {
    const base = header.trim() ? header : `Column ${index + 1}`
    const occurrence = (occurrences.get(base) ?? 0) + 1
    occurrences.set(base, occurrence)
    const key = occurrence === 1 ? base : `${base} (${occurrence})`
    data[key] = row[index] ?? ''
  })
  return data
}
function parseEmailAddresses(value: string): string[] {
  const matches = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []
  return [...new Map(matches.map((email) => [email.toLowerCase(), email.toLowerCase()])).values()]
}
function parsePhoneNumbers(value: string): string[] {
  const matches = value.match(/\+?\(?\d[\d\s().-]{5,}\d/g) ?? []
  return [
    ...new Map(
      matches
        .map((match) => {
          const phone = match.trim()
          return [phone.replace(/\D/g, ''), phone] as const
        })
        .filter(([digits]) => digits.length >= 7 && digits.length <= 15),
    ).values(),
  ]
}
function storedContacts(value: string | null): string[] {
  if (!value) return []
  try {
    const contacts = JSON.parse(value) as unknown
    return Array.isArray(contacts)
      ? contacts.filter((contact): contact is string => typeof contact === 'string')
      : []
  } catch {
    return []
  }
}
function contactValuesText(contacts: string[]): string {
  return contacts.join(', ') || '—'
}
function sameContacts(current: string[], imported: string[], kind: 'email' | 'phone'): boolean {
  const key = (value: string) =>
    kind === 'email' ? value.trim().toLowerCase() : value.replace(/\D/g, '')
  const currentValues = current.map(key).sort()
  const importedValues = imported.map(key).sort()
  return (
    currentValues.length === importedValues.length &&
    currentValues.every((value, index) => value === importedValues[index])
  )
}
function parseStandingValue(value: string): boolean | null {
  const normalized = value.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
  if (
    [
      'yes',
      'y',
      'true',
      '1',
      'good',
      'good standing',
      'current',
      'eligible',
      'in good standing',
    ].includes(normalized)
  )
    return true
  if (
    [
      'no',
      'n',
      'false',
      '0',
      'bad',
      'blocked',
      'delinquent',
      'not current',
      'ineligible',
      'not eligible',
      'not in good standing',
    ].includes(normalized)
  )
    return false
  return null
}
function originalStandingValue(value: string): string {
  return value === '' ? 'Original value: (blank)' : `Original value: ${value}`
}
