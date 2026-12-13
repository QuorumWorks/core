export function normalizeEntryCode(value: string | null | undefined): string
export function classifyEntryCode(
  value: string | null | undefined,
): 'election' | 'check-in' | 'login' | 'result-official' | null
export function formatCheckInCode(value: string | null | undefined): string
export function formatLoginCode(value: string | null | undefined): string
export function isValidEntryCode(value: string | null | undefined): boolean
