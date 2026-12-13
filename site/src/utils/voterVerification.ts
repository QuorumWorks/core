type StoredVerification = { token: string; expiresAt: string }

function storageKey(electionId: string, propertyId: string) {
  return `quorumworks.voter-verification.${electionId}.${propertyId}`
}

export function getVoterVerification(
  electionId: string,
  propertyId: string,
): StoredVerification | null {
  try {
    const key = storageKey(electionId, propertyId)
    const value = localStorage.getItem(key)
    if (!value) return null
    const stored = JSON.parse(value) as StoredVerification
    if (!stored.token || Date.parse(stored.expiresAt) <= Date.now()) {
      localStorage.removeItem(key)
      return null
    }
    return stored
  } catch {
    return null
  }
}

export function saveVoterVerification(
  electionId: string,
  propertyId: string,
  verification: StoredVerification,
) {
  try {
    localStorage.setItem(storageKey(electionId, propertyId), JSON.stringify(verification))
  } catch {
    // The in-memory token still authorizes this page if browser storage is unavailable.
  }
}
