export const CODE_PREFIXES = {
  election: 'E',
  checkIn: 'C',
  login: 'L',
  resultVerification: 'F',
} as const

export function compactCode(value: string | undefined): string {
  return value?.toUpperCase().replace(/[\s-]/g, '') ?? ''
}

export function groupCode(value: string): string {
  return value.match(/.{1,4}/g)?.join('-') ?? ''
}

export function normalizeCheckInCode(value: string | undefined): string | null {
  const compact = compactCode(value)
  return /^C\d{7}$/.test(compact) ? compact : null
}

export function normalizeElectionEntryCode(value: string | undefined): string | null {
  const compact = compactCode(value)
  return /^E[A-HJ-NP-Z2-9]{7}(?:[1-9A-Z]{4})?$/.test(compact) ? compact : null
}

export function normalizeLoginCode(value: string | undefined): string | null {
  const compact = compactCode(value)
  return /^L\d{7}$/.test(compact) ? compact : null
}

export function normalizeResultOfficialCode(value: string | undefined): string | null {
  const compact = compactCode(value)
  return /^F[A-HJ-NP-Z2-9]{11}$/.test(compact) ? compact : null
}
