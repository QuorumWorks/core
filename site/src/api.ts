const apiBase = import.meta.env.VITE_API_BASE ?? '/api/v1'

export type Ballot = {
  id: string
  name: string
  status: 'draft' | 'open' | 'closed'
  close_at: string | null
  timezone: string | null
}

export type Election = {
  id: string
  name: string
  description: string | null
  entry_code: string
  status: string
  created_at?: string
  president_property_id?: string | null
  quorum_percentage?: number
  check_in_enabled?: number
  proxies_enabled?: number
  quorum_only_proxies_enabled?: number
  ineligible_count_toward_quorum_enabled?: number
  self_service_proxies_enabled?: number
  meeting_link?: string | null
  meeting_at?: string | null
  meeting_location?: string | null
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'content-type': 'application/json', ...init?.headers },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok)
    throw new Error(payload.message ?? payload.error ?? `Request failed (${response.status})`)
  return payload as T
}
