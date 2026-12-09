<template>
  <section class="check-in-tab">
    <div class="section-heading">
      <div>
        <div class="eyebrow">HOMEOWNER ATTENDANCE</div>
        <h2>Check-in</h2>
      </div>
      <v-chip
        v-if="electionStatus"
        :color="electionStatus === 'active' ? 'primary' : 'default'"
        variant="tonal"
      >
        {{ electionStatus === 'active' ? 'open' : electionStatus }}
      </v-chip>
    </div>
    <v-alert
      v-if="checkInEnabled === false"
      type="info"
      variant="tonal"
      class="mb-5"
    >
      Check-in is disabled for this election. Re-enable it in Settings to accept check-ins and
      generate helper codes. Existing attendance records are preserved below.
    </v-alert>
    <AdminCheckInEntry
      v-if="checkInEnabled === true"
      :election-id="electionId"
      @checked-in="refreshKey++"
    />
    <CheckInSummary
      :election-id="electionId"
      :refresh-key="refreshKey"
    />
    <v-card
      variant="outlined"
      class="check-in-card mt-6 pa-5"
    >
      <div class="eyebrow">CHECK-IN HELPERS</div>
      <h3 class="mt-1">Invite someone to check in homeowners</h3>
      <p class="muted">
        Generate a separate code for check-in. Helpers can look up addresses and confirm the
        homeowner, but cannot access ballots or voter choices.
      </p>
      <div class="d-flex flex-wrap ga-2">
        <v-btn
          color="primary"
          prepend-icon="mdi-key-plus"
          :disabled="
            checkInEnabled !== true || electionStatus === 'closed' || loading || generating
          "
          :loading="generating"
          @click="generateCode"
        >
          Generate helper code
        </v-btn>
        <v-btn
          variant="outlined"
          prepend-icon="mdi-link-variant"
          :disabled="checkInEnabled !== true"
          @click="copyLink"
        >
          Copy check-in link
        </v-btn>
      </div>
      <v-alert
        v-if="newCode"
        type="success"
        variant="tonal"
        class="mt-4"
      >
        <div>
          Give this code and the check-in link to your helper. Generating a new code disables the
          previous one.
        </div>
        <strong class="helper-code">{{ newCode }}</strong>
        <v-btn
          size="small"
          variant="text"
          prepend-icon="mdi-content-copy"
          @click="copyCode"
        >
          Copy code
        </v-btn>
      </v-alert>
      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mt-4"
      >
        {{ error }}
      </v-alert>
      <v-progress-linear
        v-if="loading"
        indeterminate
        color="primary"
        class="mt-4"
      />
    </v-card>
  </section>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue'
  import { api } from '../../../../../api'
  import AdminCheckInEntry from './AdminCheckInEntry.vue'
  import CheckInSummary from './CheckInSummary.vue'

  const props = defineProps<{ electionId: string }>()
  const electionStatus = ref('')
  const checkInEnabled = ref<boolean | null>(null)
  const loading = ref(false)
  const generating = ref(false)
  const newCode = ref('')
  const error = ref('')
  const refreshKey = ref(0)

  watch(() => props.electionId, loadElection, { immediate: true })

  async function loadElection() {
    loading.value = true
    try {
      const response = await api<{ election: { status: string; check_in_enabled: number } }>(
        `/public/elections/${props.electionId}`,
      )
      electionStatus.value = response.election.status
      checkInEnabled.value = response.election.check_in_enabled === 1
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load election status.'
    } finally {
      loading.value = false
    }
  }

  async function generateCode() {
    generating.value = true
    error.value = ''
    newCode.value = ''
    try {
      const response = await api<{ code: string }>(`/elections/${props.electionId}/check-in-code`, {
        method: 'POST',
      })
      newCode.value = response.code
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not generate a check-in code.'
    } finally {
      generating.value = false
    }
  }

  async function copyCode() {
    if (newCode.value) await navigator.clipboard.writeText(newCode.value)
  }
  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/check-in/${props.electionId}`)
  }
</script>

<style scoped>
  .check-in-card {
    background: #fff;
  }
  .helper-code {
    display: block;
    font-size: 1.5rem;
    letter-spacing: 0.14em;
    margin-top: 10px;
  }
</style>
