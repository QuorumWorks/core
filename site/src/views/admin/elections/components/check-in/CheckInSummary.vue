<template>
  <v-card
    variant="outlined"
    class="check-in-summary mt-5 pa-4 pa-md-5"
  >
    <div class="d-flex flex-wrap align-center justify-space-between ga-3">
      <div>
        <div class="eyebrow">ELECTION CHECK-IN</div>
        <strong class="summary-count">
          {{ quorum ? `${quorum.representedCount} of ${quorum.eligibleCount}` : '—' }}
          quorum-eligible addresses represented
        </strong>
      </div>
      <v-chip
        v-if="quorum"
        :color="quorum.reached ? 'success' : 'warning'"
        variant="tonal"
        size="large"
      >
        {{
          quorum.reached
            ? 'Quorum reached'
            : `Need ${Math.max(0, quorum.requiredCount - quorum.representedCount)} more to hit quorum`
        }}
      </v-chip>
      <v-chip
        v-if="summary?.proxySubmittedCount"
        color="info"
        variant="tonal"
      >
        {{ summary.proxySubmittedCount }} homeowners represented by proxy

</v-chip>
      <v-btn
        class="no-print"
        variant="outlined"
        color="primary"
        prepend-icon="mdi-printer-outline"
        :disabled="!summary || printing"
        :loading="printing"
        @click="printCheckInSheet"
      >
        Print check-in sheet
      </v-btn>
    </div>
    <v-progress-linear
      v-if="quorum"
      class="mt-4"
      :model-value="
        quorum.eligibleCount ? (quorum.representedCount / quorum.eligibleCount) * 100 : 0
      "
      color="primary"
      height="9"
      rounded
    />
    <v-progress-linear
      v-else
      indeterminate
      color="primary"
      class="mt-4"
    />
    <v-alert
      v-if="error"
      type="info"
      class="mt-3"
    >
      {{ error }}
    </v-alert>
    <div class="attendance-list mt-5">
      <div class="eyebrow mb-2">ALREADY CHECKED IN</div>
      <div
        v-if="summary && !summary.entries.length"
        class="empty-attendance"
      >
        No homeowners checked in yet.
      </div>
      <v-table
        v-else-if="summary?.entries.length"
        density="comfortable"
        class="attendance-table"
      >
        <thead>
          <tr>
            <th>Homeowner</th>
            <th>Property</th>
            <th>Participation</th>
            <th>Check-in / proxy</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="entry in summary.entries"
            :key="entry.propertyId"
          >
            <td>{{ entry.ownerName || 'Name not on file' }}</td>
            <td>{{ entry.address }}</td>
            <td class="participation-chips">
              <v-chip
                v-if="entry.source === 'check-in' || entry.source === 'both'"
                size="small"
                color="success"
                variant="tonal"
              >
                Checked in
              </v-chip>
              <v-chip
                v-if="entry.source === 'proxy' || entry.source === 'both'"
                size="small"
                color="info"
                variant="tonal"
              >
                Proxy submitted
              </v-chip>
            </td>
            <td>
              <div v-if="entry.helperName">By {{ entry.helperName }}</div>
              <div v-if="entry.proxyScope">Proxy: {{ proxyDestination(entry) }}</div>
            </td>
            <td>
              <div v-if="entry.helperName">Check-in: {{ formatDateTime(entry.checkedInAt) }}</div>
              <div v-if="entry.proxySubmittedAt">
                Proxy: {{ formatDateTime(entry.proxySubmittedAt) }}
              </div>
            </td>
          </tr>
        </tbody>
      </v-table>
    </div>
  </v-card>
</template>

<script setup lang="ts">
  import { onMounted, onUnmounted, ref, watch } from 'vue'
  import { api } from '../../../../../api'

  const props = defineProps<{ electionId: string; refreshKey?: number }>()
  const summary = ref<{
    proxySubmittedCount: number
    entries: Array<{
      propertyId: string
      address: string
      ownerName: string | null
      helperName: string | null
      checkedInAt: string
      proxySubmittedAt: string | null
      proxyAddress: string | null
      proxyScope: 'voting' | 'quorum_only' | null
      isPresident: number
      source: 'check-in' | 'proxy' | 'both'
    }>
  } | null>(null)
  const quorum = ref<{
    homeownerCount: number
    eligibleCount: number
    representedCount: number
    requiredCount: number
    reached: boolean
  } | null>(null)
  const error = ref('')
  const printing = ref(false)
  let timer: ReturnType<typeof setInterval> | undefined
  let loadVersion = 0

  async function load() {
    const electionId = props.electionId
    const requestVersion = ++loadVersion
    try {
      const [checkInResponse, quorumResponse] = await Promise.all([
        api<{ summary: NonNullable<typeof summary.value> }>(
          `/elections/${electionId}/check-in-summary`,
        ),
        api<{ quorum: NonNullable<typeof quorum.value> }>(`/elections/${electionId}/quorum`),
      ])
      if (electionId !== props.electionId || requestVersion !== loadVersion) return
      summary.value = checkInResponse.summary
      quorum.value = quorumResponse.quorum
      error.value = ''
    } catch (cause) {
      if (electionId !== props.electionId || requestVersion !== loadVersion) return
      summary.value = null
      quorum.value = null
      error.value = cause instanceof Error ? cause.message : 'Could not load check-in status.'
    }
  }

  function formatDateTime(value: string) {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
  }

  function proxyDestination(entry: NonNullable<typeof summary.value>['entries'][number]) {
    if (entry.proxyScope === 'quorum_only') return 'Quorum only'
    if (entry.isPresident) return 'HOA president'
    return entry.proxyAddress || 'No recipient'
  }

  function escapeHtml(value: string) {
    return value.replace(
      /[&<>"']/g,
      (character) =>
        ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
        })[character] ?? character,
    )
  }

  async function printCheckInSheet() {
    if (!summary.value || printing.value) return
    const printWindow = window.open('', '_blank', 'width=1100,height=800')
    if (!printWindow) {
      error.value = 'Allow pop-ups for this site to open the check-in sheet.'
      return
    }
    printing.value = true
    error.value = ''
    try {
      const [checkInResult, propertyResult] = await Promise.all([
        api<{ summary: NonNullable<typeof summary.value> }>(
          `/elections/${props.electionId}/check-in-summary`,
        ),
        api<{
          election: { name: string; ineligible_count_toward_quorum_enabled: number }
          properties: Array<{
            id: string
            address: string
            owner_name: string | null
            in_good_standing: number
          }>
        }>(`/elections/${props.electionId}/properties`),
      ])
      const currentSummary = checkInResult.summary
      summary.value = currentSummary
      const eligibleProperties = propertyResult.properties.filter(
        (property) =>
          propertyResult.election.ineligible_count_toward_quorum_enabled === 1 ||
          property.in_good_standing === 1,
      )
      const entriesByProperty = new Map(
        currentSummary.entries.map((entry) => [entry.propertyId, entry] as const),
      )
      const rows = eligibleProperties
        .map((property) => {
          const entry = entriesByProperty.get(property.id)
          const isCheckedIn = entry?.source === 'check-in' || entry?.source === 'both'
          const proxy = entry?.proxyScope ? proxyDestination(entry) : ''
          return `<tr>
            <td>${escapeHtml(property.owner_name || 'Name not on file')}</td>
            <td>${escapeHtml(property.address)}</td>
            <td>${escapeHtml(proxy)}</td>
            <td class="present"><span class="checkbox">${isCheckedIn ? '✓' : ''}</span></td>
            <td>${escapeHtml(entry?.helperName ?? '')}</td>
            <td>${entry && isCheckedIn ? escapeHtml(formatDateTime(entry.checkedInAt)) : ''}</td>
          </tr>`
        })
        .join('')
      const printedAt = escapeHtml(new Date().toLocaleString())
      const title = `${propertyResult.election.name} check-in sheet`
      printWindow.document.open()
      printWindow.document.write(`<!doctype html>
        <html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
        <style>
          @page { size: landscape; margin: 0.45in; }
          * { box-sizing: border-box; }
          body { margin: 0; color: #26372f; font: 11pt Arial, sans-serif; }
          h1 { margin: 0 0 6px; font-size: 20pt; }
          .meta { margin: 0 0 16px; color: #52665d; font-size: 9pt; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; }
          th, td { padding: 8px 9px; border: 1px solid #9ca99f; text-align: left; vertical-align: middle; overflow-wrap: anywhere; }
          th { background: #edf2ed; font-size: 9pt; }
          tbody tr { height: 0.42in; break-inside: avoid; }
          .present { text-align: center; }
          .checkbox { display: inline-grid; place-items: center; width: 17px; height: 17px; border: 1.5px solid #52665d; font-size: 13px; font-weight: 700; }
          footer { margin-top: 14px; color: #52665d; font-size: 8pt; }
          @media print { thead { display: table-header-group; } }
        </style></head><body>
          <h1>${escapeHtml(title)}</h1>
          <p class="meta">${eligibleProperties.length} eligible homeowners · Printed ${printedAt}</p>
          <table><thead><tr><th>Homeowner</th><th>Property</th><th>Proxy on file</th><th>Present</th><th>Checked in by</th><th>Check-in time</th></tr></thead><tbody>${rows}</tbody></table>
          <footer>Mark Present for each homeowner who attends in person. Existing digital check-ins and proxy assignments are shown as recorded when this sheet was printed.</footer>
        </body></html>`)
      printWindow.document.close()
      printWindow.addEventListener('afterprint', () => printWindow.close(), { once: true })
      printWindow.focus()
      printWindow.print()
    } catch (cause) {
      printWindow.close()
      error.value = cause instanceof Error ? cause.message : 'Could not prepare the check-in sheet.'
    } finally {
      printing.value = false
    }
  }

  watch(
    () => props.electionId,
    () => {
      loadVersion += 1
      summary.value = null
      quorum.value = null
      error.value = ''
      void load()
    },
    { immediate: true },
  )
  watch(
    () => props.refreshKey,
    () => void load(),
  )
  onMounted(() => {
    timer = setInterval(() => void load(), 20_000)
  })
  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })
  defineExpose({ load })
</script>

<style scoped>
  .check-in-summary {
    background: #fff;
    border-color: #dce6dc;
  }
  .summary-count {
    display: block;
    font-size: 1.2rem;
    margin-top: 4px;
  }
  .empty-attendance {
    padding: 18px 14px;
    border: 1px dashed #cdd8cc;
    border-radius: 10px;
    color: #5f7065;
    text-align: center;
  }
  .attendance-table {
    border: 1px solid #e2e8e1;
    border-radius: 10px;
  }
  .participation-chips {
    min-width: 150px;
  }
  @media (max-width: 700px) {
    .attendance-table :deep(th),
    .attendance-table :deep(td) {
      padding-inline: 8px;
      white-space: normal;
    }
  }
</style>
