const streetSuffixPattern =
  /\b(?:street|st|road|rd|avenue|ave|boulevard|blvd|drive|dr|court|ct|circle|cir|place|pl|lane|ln|way|parkway|pkwy|trail|trl|terrace|ter|loop|highway|hwy|pike|path|square|sq|plaza|plz|row|walk)\b\.?/gi
const unitPrefixPattern = /^(?:apt(?:artment)?\.?\b|unit\b|suite\b|ste\b|#)/i

export function formatPostalAddress(value: string | null | undefined): string {
  const originalLines = (value ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (originalLines.length > 1) return originalLines.join('\n')

  const address = originalLines[0] ?? ''
  const stateZip = /^(.*?)(?:,\s*|\s+)([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/i.exec(address)
  if (!stateZip) return address

  const prefix = stateZip[1]!.trim().replace(/,\s*$/, '')
  const stateAndZip = `${stateZip[2]!.toUpperCase()} ${stateZip[3]}`
  const commaParts = prefix
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (commaParts.length > 1) {
    let street = commaParts.shift()!
    if (commaParts[0] && unitPrefixPattern.test(commaParts[0])) street += `, ${commaParts.shift()}`
    const city = commaParts.join(', ')
    return `${street}\n${city}, ${stateAndZip}`
  }

  let suffixEnd = -1
  let match: RegExpExecArray | null
  while ((match = streetSuffixPattern.exec(prefix)) !== null) {
    const end = match.index + match[0].length
    if (prefix.slice(end).trim()) suffixEnd = end
  }
  if (suffixEnd > 0) {
    const street = prefix.slice(0, suffixEnd).trim()
    const city = prefix.slice(suffixEnd).trim().replace(/,$/, '')
    return `${street}\n${city}, ${stateAndZip}`
  }

  return `${prefix}\n${stateAndZip}`
}
