const keyPrefix = 'quorumworks.property.'

export function getRememberedPropertyId(electionId: string): string {
  try {
    return localStorage.getItem(`${keyPrefix}${electionId}`) ?? ''
  } catch {
    return ''
  }
}

export function rememberPropertyId(electionId: string, propertyId: string): boolean {
  try {
    localStorage.setItem(`${keyPrefix}${electionId}`, propertyId)
    return true
  } catch {
    return false
  }
}

export function forgetPropertyId(electionId: string): void {
  try {
    localStorage.removeItem(`${keyPrefix}${electionId}`)
  } catch {
    // The election page can still be used when browser storage is unavailable.
  }
}
