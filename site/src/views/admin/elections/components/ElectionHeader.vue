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
  <v-alert
    v-if="isAdmin && election?.status === 'draft'"
    type="info"
    variant="tonal"
    class="mb-8"
    prepend-icon="mdi-information-outline"
  >
    When you’re ready for homeowners to submit proxies, change the election to Open in Settings.
    This gives them access to submit proxies; ballots stay closed until you open each one from the
    Ballots tab.
  </v-alert>
  <v-alert
    v-if="
      !isAdmin && (election?.meeting_link || election?.meeting_at || election?.meeting_location)
    "
    type="info"
    variant="tonal"
    class="mb-8"
  >
    <div class="d-flex flex-wrap align-center justify-space-between ga-4">
      <div>
        <strong>Meeting details</strong>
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
  </v-alert>
</template>

<script setup lang="ts">
  import { computed, ref, watch } from 'vue'
  import { useRouter } from 'vue-router'
  import { api, type Election } from '../../../../api'
  import { inferMeetingLocation } from '../../../../utils/meetingLocation'

  const props = defineProps<{ electionId: string; isAdmin: boolean }>()
  const emit = defineEmits<{
    (event: 'check-in-enabled', enabled: boolean): void
    (event: 'proxies-enabled', enabled: boolean): void
    (event: 'quorum-only-proxies-enabled', enabled: boolean): void
    (event: 'self-service-proxies-enabled', enabled: boolean): void
  }>()
  const router = useRouter()
  const election = ref<Election | null>(null)
  const error = ref('')
  const displayMeetingLocation = computed(
    () =>
      election.value?.meeting_location?.trim() ||
      inferMeetingLocation(election.value?.meeting_link),
  )

  watch(() => props.electionId, loadElection, { immediate: true })

  async function loadElection() {
    election.value = null
    error.value = ''
    try {
      const result = await api<{ election: Election }>(`/public/elections/${props.electionId}`)
      election.value = result.election
      emit('check-in-enabled', result.election.check_in_enabled === 1)
      emit('proxies-enabled', result.election.proxies_enabled === 1)
      emit('quorum-only-proxies-enabled', result.election.quorum_only_proxies_enabled === 1)
      emit('self-service-proxies-enabled', result.election.self_service_proxies_enabled !== 0)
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
  .meeting-detail {
    font-size: 1.05rem;
    line-height: 1.5;
  }
</style>
