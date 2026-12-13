<template>
  <v-alert
    v-if="error"
    type="error"
    variant="tonal"
  >
    {{ error }}
  </v-alert>
  <div
    v-else-if="election"
    class="election-heading mb-8"
  >
    <div>
      <div class="eyebrow">ELECTION WORKSPACE</div>
      <h1>{{ election.name }}</h1>
      <p class="muted">
        {{ election.description || 'Manage ballots, property eligibility, and election settings.' }}
      </p>
    </div>
    <div
      v-if="!isAdmin"
      class="code-box"
    >
      <span>ELECTION ENTRY CODE</span>
      <strong>{{ election.entry_code }}</strong>
      <div class="d-flex ga-1">
        <v-btn
          size="small"
          variant="text"
          prepend-icon="mdi-content-copy"
          @click="copyCode"
        >
          Copy code
        </v-btn>
        <v-btn
          size="small"
          variant="text"
          prepend-icon="mdi-link-variant"
          @click="copyLink"
        >
          Copy link
        </v-btn>
      </div>
    </div>
  </div>
  <div
    v-else
    class="d-flex justify-center py-6"
  >
    <v-progress-circular
      indeterminate
      color="primary"
    />
  </div>
  <v-card
    v-if="isAdmin && election?.status === 'draft'"
    variant="outlined"
    class="election-setup-card mb-8"
  >
    <div class="setup-layout">
      <div class="setup-heading">
        <v-icon
          class="setup-icon"
          size="24"
        >
          mdi-clipboard-check-outline
        </v-icon>
        <div>
          <div class="eyebrow">ELECTION SETUP</div>
          <h2>Get your election ready</h2>
          <p>
            Opening lets homeowners submit proxies. Ballots stay closed until you open them from the
            Ballots tab.
          </p>
        </div>
      </div>
      <div
        class="setup-checklist"
        role="group"
        aria-label="Election setup checklist"
      >
        <button
          type="button"
          class="setup-step"
          :class="{ 'is-complete': (homeownerCount ?? 0) > 0 }"
          @click="navigateToTab('addresses')"
        >
          <v-icon>{{
            (homeownerCount ?? 0) > 0 ? 'mdi-check-circle' : 'mdi-circle-outline'
          }}</v-icon>
          <span>Import homeowners</span>
          <v-icon class="step-action">mdi-arrow-right</v-icon>
        </button>
        <button
          type="button"
          class="setup-step"
          :class="{ 'is-complete': quorumRequirementConfigured }"
          @click="emit('open-quorum-settings')"
        >
          <v-icon>{{
            quorumRequirementConfigured ? 'mdi-check-circle' : 'mdi-circle-outline'
          }}</v-icon>
          <span>Set quorum requirement</span>
          <v-icon class="step-action">mdi-arrow-right</v-icon>
        </button>
        <button
          type="button"
          class="setup-step"
          :class="{ 'is-complete': proxyRequirementsConfigured }"
          @click="navigateToTab('proxies')"
        >
          <v-icon>{{
            proxyRequirementsConfigured ? 'mdi-check-circle' : 'mdi-circle-outline'
          }}</v-icon>
          <span>Set proxy requirements</span>
          <v-icon class="step-action">mdi-arrow-right</v-icon>
        </button>
        <button
          type="button"
          class="setup-step"
          :class="{ 'is-complete': eventDetailsConfigured }"
          @click="emit('open-event-settings')"
        >
          <v-icon>{{ eventDetailsConfigured ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon>
          <span>Set event details <small>(if applicable)</small></span>
          <v-icon class="step-action">mdi-arrow-right</v-icon>
        </button>
        <button
          type="button"
          class="setup-step"
          @click="emit('open-election-settings')"
        >
          <v-icon>mdi-circle-outline</v-icon>
          <span>Open election</span>
          <v-icon class="step-action">mdi-arrow-right</v-icon>
        </button>
        <slot
          name="setup-checkoffs"
          :election="election"
          :navigate-to-tab="navigateToTab"
        />
      </div>
    </div>
  </v-card>
  <v-card
    v-if="
      !isAdmin && (election?.meeting_link || election?.meeting_at || election?.meeting_location)
    "
    variant="outlined"
    class="meeting-details-card pa-4 pa-md-5 mb-8"
  >
    <div class="d-flex flex-wrap align-center justify-space-between ga-4">
      <div class="meeting-details-copy">
        <div class="meeting-details-title">
          <v-icon
            color="primary"
            size="20"
          >
            mdi-calendar-clock
          </v-icon>
          <strong>Meeting details</strong>
        </div>
        <div
          v-if="election.meeting_at"
          class="muted meeting-detail"
        >

          Time: {{ formatMeetingTime(election.meeting_at) }}
        </div>
        <div
          v-if="displayMeetingLocation"
          class="muted meeting-detail"
        >

          Location: {{ displayMeetingLocation }}
        </div>
      </div>
      <v-btn
        v-if="election.meeting_link"
        :href="election.meeting_link"
        target="_blank"
        rel="noopener noreferrer"
        color="primary"
        prepend-icon="mdi-open-in-new"
      >
        Join online
      </v-btn>
    </div>
  </v-card>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { api, type Election } from '../../../../api'
  import { inferMeetingLocation } from '../../../../utils/meetingLocation'

  const props = defineProps<{
    electionId: string
    isAdmin: boolean
    homeownerCount?: number | null
    eventDetailsConfigured?: boolean | null
  }>()
  const emit = defineEmits<{
    (event: 'check-in-enabled', enabled: boolean): void
    (event: 'election-state', value: { status: string; meetingAt: string | null }): void
    (event: 'proxies-enabled', enabled: boolean): void
    (event: 'quorum-only-proxies-enabled', enabled: boolean): void
    (event: 'self-service-proxies-enabled', enabled: boolean): void
    (event: 'navigate-to-tab', tab: string): void
    (event: 'open-event-settings'): void
    (event: 'open-quorum-settings'): void
    (event: 'open-election-settings'): void
    (event: 'event-details-configured', configured: boolean): void
  }>()
  const router = useRouter()
  const election = ref<Election | null>(null)
  const error = ref('')
  const displayMeetingLocation = computed(
    () =>
      election.value?.meeting_location?.trim() ||
      inferMeetingLocation(election.value?.meeting_link),
  )
  const proxyRequirementsConfigured = computed(
    () =>
      !!election.value &&
      (election.value.proxies_enabled === 1 || election.value.quorum_only_proxies_enabled === 1) &&
      election.value.self_service_proxies_enabled !== 0,
  )
  const quorumRequirementConfigured = computed(
    () =>
      Number.isInteger(election.value?.quorum_percentage) &&
      (election.value?.quorum_percentage ?? 0) >= 1,
  )
  const eventDetailsConfigured = computed(
    () =>
      props.eventDetailsConfigured ??
      Boolean(
        election.value?.meeting_at ||
        election.value?.meeting_location?.trim() ||
        election.value?.meeting_link?.trim(),
      ),
  )

  function navigateToTab(tab: string) {
    emit('navigate-to-tab', tab)
  }

  watch(() => props.electionId, loadElection, { immediate: true })

  async function loadElection() {
    election.value = null
    error.value = ''
    try {
      const result = await api<{ election: Election }>(`/public/elections/${props.electionId}`)
      election.value = result.election
      emit('election-state', {
        status: result.election.status,
        meetingAt: result.election.meeting_at ?? null,
      })
      emit('check-in-enabled', result.election.check_in_enabled === 1)
      emit('proxies-enabled', result.election.proxies_enabled === 1)
      emit('quorum-only-proxies-enabled', result.election.quorum_only_proxies_enabled === 1)
      emit('self-service-proxies-enabled', result.election.self_service_proxies_enabled !== 0)
      emit(
        'event-details-configured',
        Boolean(
          result.election.meeting_at ||
          result.election.meeting_location?.trim() ||
          result.election.meeting_link?.trim(),
        ),
      )
      if (!props.isAdmin) {
        const session = await api<{ user: { role: string } | null }>('/auth/me')
        if (session.user?.role === 'admin')
          await router.replace(`/admin/elections/${props.electionId}/ballots`)
      }
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load this election.'
    }
  }

  async function copyCode() {
    if (election.value) await navigator.clipboard.writeText(election.value.entry_code)
  }
  async function copyLink() {
    if (election.value)
      await navigator.clipboard.writeText(
        `${window.location.origin}/elections/${election.value.id}`,
      )
  }
  function formatMeetingTime(value: string): string {
    const date = new Date(value)
    return Number.isFinite(date.getTime())
      ? date.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'short' })
      : 'Time unavailable'
  }
</script>

<style scoped>
  .election-setup-card {
    padding: 0.85rem 1rem;
    border: 2px solid rgb(var(--v-theme-primary));
    border-left-width: 5px;
    border-radius: 12px;
    background: #fff;
    box-shadow: 0 4px 14px rgb(24 39 75 / 8%);
  }

  .setup-layout {
    display: grid;
    grid-template-columns: minmax(230px, 0.85fr) minmax(0, 1.3fr);
    align-items: center;
    gap: 1rem 1.5rem;
  }

  .setup-heading {
    display: flex;
    align-items: flex-start;
    gap: 0.7rem;
  }

  .setup-icon {
    flex: 0 0 auto;
    color: rgb(var(--v-theme-primary));
  }

  .setup-heading h2 {
    margin: 0.1rem 0 0.25rem;
    color: #173d38;
    font-size: 1.05rem;
  }

  .setup-heading :deep(.eyebrow) {
    color: #476156;
    font-weight: 700;
  }

  .setup-heading p {
    margin: 0;
    color: #334155;
    font-size: 0.85rem;
    line-height: 1.4;
  }

  .setup-checklist {
    display: grid;
    gap: 0.3rem;
  }

  .election-setup-card :deep(.setup-step) {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    min-height: 36px;
    padding: 0.35rem 0.55rem;
    color: #173d38;
    text-align: left;
    border: 1px solid #cbd5d1;
    border-radius: 7px;
    background: #fff;
    cursor: pointer;
  }

  .election-setup-card :deep(.setup-step > :first-child) {
    color: #9a5b00;
  }

  .election-setup-card :deep(.setup-step.is-complete > :first-child) {
    color: #187044;
  }

  .election-setup-card :deep(.setup-step span) {
    flex: 1;
    font-size: 0.9rem;
    font-weight: 650;
  }

  .election-setup-card :deep(.setup-step small) {
    color: #52665a;
    font-size: 0.78rem;
    font-weight: 500;
  }

  .election-setup-card :deep(.setup-step .step-action) {
    color: #52665a;
  }

  .election-setup-card :deep(.setup-step:hover),
  .election-setup-card :deep(.setup-step:focus-visible) {
    border-color: rgb(var(--v-theme-primary));
    outline: 2px solid rgb(var(--v-theme-primary), 0.22);
    outline-offset: 1px;
    background: #f3f8f5;
  }

  @media (max-width: 700px) {
    .setup-layout {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  .meeting-detail {
    font-size: 1.05rem;
    line-height: 1.5;
  }
  .meeting-details-card {
    border-color: #dce6dc;
    border-radius: 14px;
    background: #fff;
  }
  .meeting-details-copy {
    display: grid;
    gap: 7px;
  }
  .meeting-details-title {
    display: flex;
    align-items: center;
    gap: 9px;
    color: #304238;
    font-size: 16px;
  }
</style>
