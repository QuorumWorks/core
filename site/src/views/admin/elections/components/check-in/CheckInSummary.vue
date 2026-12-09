<template>
  <v-card
    variant="outlined"
    class="check-in-summary mt-5 pa-4 pa-md-5"
  >
    <div class="d-flex flex-wrap align-center justify-space-between ga-3">
      <div>
        <div class="eyebrow">ELECTION CHECK-IN</div>
        <strong class="summary-count">
          {{ summary?.checkedInCount ?? '—' }} / {{ summary?.homeownersCount ?? '—' }} homeowners
          checked in or represented
        </strong>
      </div>
      <v-chip
        v-if="summary"
        :color="summary.quorumReached ? 'success' : 'warning'"
        variant="tonal"
        size="large"
      >
        {{
          summary.quorumReached
            ? 'Quorum reached'
            : `Need ${summary.quorumRemainingCount} more to hit quorum`
        }}
      </v-chip>
      <v-chip
        v-if="summary?.proxySubmittedCount"
        color="info"
        variant="tonal"
      >
        {{ summary.proxySubmittedCount }} proxy submissions

</v-chip>
    </div>
    <v-progress-linear
      v-if="summary"
      class="mt-4"
      :model-value="
        summary.homeownersCount ? (summary.checkedInCount / summary.homeownersCount) * 100 : 0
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
      variant="tonal"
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
    checkedInCount: number
    homeownersCount: number
    quorumRemainingCount: number
    quorumReached: boolean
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
  const error = ref('')
  let timer: ReturnType<typeof setInterval> | undefined

  async function load() {
    try {
      const response = await api<{ summary: NonNullable<typeof summary.value> }>(
        `/elections/${props.electionId}/check-in-summary`,
      )
      summary.value = response.summary
      error.value = ''
    } catch (cause) {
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

  watch(
    () => [props.electionId, props.refreshKey],
    () => void load(),
  )
  onMounted(() => {
    void load()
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
