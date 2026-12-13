import type { Election } from '../../api'

const storageKey = 'quorumworks.remembered-elections.v1'

function isElection(value: unknown): value is Election {
  if (!value || typeof value !== 'object') return false
  const election = value as Partial<Election>
  return (
    typeof election.id === 'string' &&
    typeof election.name === 'string' &&
    typeof election.entry_code === 'string' &&
    typeof election.status === 'string' &&
    (election.created_at === undefined || typeof election.created_at === 'string') &&
    (typeof election.description === 'string' || election.description === null)
  )
}

export function getRememberedElections(): Election[] {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter(isElection) : []
  } catch {
    return []
  }
}

export function rememberElection(election: Election): boolean {
  try {
    const elections = getRememberedElections().filter((item) => item.id !== election.id)
    localStorage.setItem(storageKey, JSON.stringify([election, ...elections]))
    return true
  } catch {
    return false
  }
}
