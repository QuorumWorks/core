export function normalizeEntryCode(value) {
  const compact = String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  const type = compact[0]
  if (type === 'E') return groupCode(`E${compact.slice(1).replace(/0/g, 'O').slice(0, 11)}`)
  if (type === 'C' || type === 'L')
    return groupCode(`${type}${compact.slice(1).replace(/\D/g, '').slice(0, 7)}`)
  if (type === 'F')
    return groupCode(
      `F${compact
        .slice(1)
        .replace(/[^A-HJ-NP-Z2-9]/g, '')
        .slice(0, 11)}`,
    )
  return groupCode(compact.slice(0, 8))
}

export function formatCheckInCode(value) {
  return groupCode(
    String(value ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8),
  )
}

export function formatLoginCode(value) {
  return groupCode(
    String(value ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8),
  )
}

export function isValidEntryCode(value) {
  return classifyEntryCode(value) !== null
}

export function classifyEntryCode(value) {
  const compact = String(value ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
  if (/^E[A-HJ-NP-Z2-9]{7}(?:[1-9A-Z]{4})?$/.test(compact)) return 'election'
  if (/^C\d{7}$/.test(compact)) return 'check-in'
  if (/^L\d{7}$/.test(compact)) return 'login'
  if (/^F[A-HJ-NP-Z2-9]{11}$/.test(compact)) return 'result-official'
  return null
}

function groupCode(value) {
  return value.match(/.{1,4}/g)?.join('-') ?? ''
}
