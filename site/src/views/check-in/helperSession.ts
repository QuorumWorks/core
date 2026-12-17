const checkInCodes = new Map<string, string>()
const helperNames = new Map<string, string>()

export function storeCheckInCode(electionId: string, code: string) {
  checkInCodes.set(electionId, code)
  try {
    sessionStorage.setItem(`qw.check-in.${electionId}`, code)
  } catch {
    // Session storage can be unavailable in browsers with restricted site data.
  }
}

export function readCheckInCode(electionId: string): string {
  const currentCode = checkInCodes.get(electionId)
  if (currentCode) return currentCode
  try {
    const storedCode = sessionStorage.getItem(`qw.check-in.${electionId}`)
    if (storedCode) return storedCode
  } catch {
    // Keep the current navigation working without persistent browser storage.
  }
  return checkInCodes.get(electionId) ?? ''
}

export function storeCheckInHelperName(electionId: string, helperName: string) {
  helperNames.set(electionId, helperName)
  try {
    sessionStorage.setItem(`qw.check-in-helper.${electionId}`, helperName)
  } catch {
    // The helper name is kept in memory for this page session.
  }
}

export function clearCheckInHelperName(electionId: string) {
  helperNames.delete(electionId)
  try {
    sessionStorage.removeItem(`qw.check-in-helper.${electionId}`)
  } catch {
    // The helper name is cleared from memory even when session storage is unavailable.
  }
}

export function readCheckInHelperName(electionId: string): string {
  const currentName = helperNames.get(electionId)
  if (currentName) return currentName
  try {
    const storedName = sessionStorage.getItem(`qw.check-in-helper.${electionId}`)
    if (storedName) return storedName
  } catch {
    // Keep the current navigation working without persistent browser storage.
  }
  return helperNames.get(electionId) ?? ''
}
