<template>
  <v-card
    variant="outlined"
    class="vote-monitor mb-6"
  >
    <div class="monitor-heading">
      <div>
        <div class="eyebrow">LIVE VOTING</div>
        <h3>Addresses that have voted</h3>
        <p class="muted">
          {{ voters.length }} {{ voters.length === 1 ? 'vote' : 'votes' }} recorded
        </p>
        <p
          v-if="countdown"
          class="close-countdown"
        >

          Vote closes in {{ countdown }}
        </p>
      </div>
      <div class="monitor-actions">
        <v-btn
          variant="text"
          prepend-icon="mdi-refresh"
          :loading="loading"
          aria-label="Refresh voter list"
          @click="loadVoters"
        >
          Refresh
        </v-btn>
        <v-btn
          color="error"
          variant="outlined"
          :prepend-icon="closeAt ? 'mdi-timer-refresh-outline' : 'mdi-timer-outline'"
          :loading="closing"
          :disabled="loading"
          @click="openCloseConfirmation"
        >
          {{ closeAt ? 'Restart 5-minute countdown' : 'Close in 5 minutes' }}
        </v-btn>
        <v-btn
          v-if="closeAt"
          variant="text"
          prepend-icon="mdi-timer-off-outline"
          :loading="closing"
          :disabled="loading"
          @click="openCancelConfirmation"
        >
          Cancel timer
        </v-btn>
      </div>
    </div>

    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
      class="mx-5 mb-4"
    >
      {{ error }}
    </v-alert>
    <div
      v-if="loading && !voters.length"
      class="pa-5 muted"
    >
      Loading votes…
    </div>
    <div
      v-else-if="!voters.length"
      class="pa-5 muted"
    >
      No addresses have voted yet.
    </div>
    <v-list
      v-else
      class="voter-list"
      aria-label="Addresses that have voted"
    >
      <v-list-item
        v-for="voter in voters"
        :key="voter.address"
        class="voter-row"
      >
        <template #prepend>
          <v-icon :color="voter.submittedByProxy ? '#4C3575' : '#20583F'">
            {{ voter.submittedByProxy ? 'mdi-account-switch-outline' : 'mdi-home-account' }}
          </v-icon>
        </template>
        <template #title>{{ voter.address }}</template>
        <template #append>
          <v-chip
            size="small"
            variant="flat"
            class="vote-method-chip"
            :color="voter.submittedByProxy ? '#4C3575' : '#20583F'"
          >
            {{ voter.submittedByProxy ? 'Proxy vote' : 'Owner vote' }}
          </v-chip>
        </template>
      </v-list-item>
    </v-list>
    <div class="monitor-footer">
      Voter list refreshes every 15 seconds. Vote status refreshes every 5 seconds.
    </div>
    <ConfirmCloseCountdownDialog
      :open="confirmCloseOpen"
      :action="confirmationAction"
      :loading="closing"
      :error="error"
      @cancel="confirmCloseOpen = false"
      @confirm="confirmCloseAction"
    />
  </v-card>
</template>

<script setup lang="ts">
  import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
  import { api } from '../../../../api'
  import ConfirmCloseCountdownDialog from './ConfirmCloseCountdownDialog.vue'

  const props = defineProps<{ ballotId: string }>()
  const emit = defineEmits<{ (event: 'closed'): void }>()
  type Voter = { address: string; submittedByProxy: boolean }

  const voters = ref<Voter[]>([])
  const error = ref('')
  const loading = ref(false)
  const closing = ref(false)
  const closeAt = ref<string | null>(null)
  const confirmCloseOpen = ref(false)
  const confirmationAction = ref<'start' | 'reset' | 'cancel'>('start')
  const now = ref(Date.now())
  const countdown = computed(() => {
    if (!closeAt.value) return ''
    const remaining = Math.max(0, Math.ceil((Date.parse(closeAt.value) - now.value) / 1000))
    const minutes = Math.floor(remaining / 60)
    const seconds = remaining % 60
    return `${minutes}:${String(seconds).padStart(2, '0')}`
  })
  let voterRefreshTimer: ReturnType<typeof setInterval> | undefined
  let statusPollTimer: ReturnType<typeof setInterval> | undefined
  let countdownTimer: ReturnType<typeof setInterval> | undefined

  watch(
    () => props.ballotId,
    () => {
      void loadVoters()
      void pollStatus()
    },
  )
  onMounted(() => {
    void loadVoters()
    void pollStatus()
    voterRefreshTimer = setInterval(() => void loadVoters(), 15_000)
    statusPollTimer = setInterval(() => void pollStatus(), 5_000)
    countdownTimer = setInterval(() => {
      now.value = Date.now()
    }, 1_000)
  })
  onUnmounted(() => {
    if (voterRefreshTimer) clearInterval(voterRefreshTimer)
    if (statusPollTimer) clearInterval(statusPollTimer)
    if (countdownTimer) clearInterval(countdownTimer)
  })

  async function loadVoters() {
    if (loading.value) return
    loading.value = true
    error.value = ''
    try {
      const response = await api<{ voters: Voter[] }>(`/ballots/${props.ballotId}/voters`)
      voters.value = response.voters
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not load voter status.'
    } finally {
      loading.value = false
    }
  }

  async function pollStatus() {
    try {
      const response = await api<{
        ballot: { status: 'open' | 'closed'; close_at: string | null }
      }>(`/public/ballots/${props.ballotId}/status`)
      closeAt.value = response.ballot.close_at
      if (response.ballot.status === 'closed') emit('closed')
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not check vote status.'
    }
  }

  function openCloseConfirmation() {
    error.value = ''
    confirmationAction.value = closeAt.value ? 'reset' : 'start'
    confirmCloseOpen.value = true
  }

  function openCancelConfirmation() {
    error.value = ''
    confirmationAction.value = 'cancel'
    confirmCloseOpen.value = true
  }

  async function confirmCloseAction() {
    if (closing.value) return
    closing.value = true
    error.value = ''
    try {
      if (confirmationAction.value === 'cancel') {
        await api(`/ballots/${props.ballotId}/cancel-close-countdown`, { method: 'POST' })
        closeAt.value = null
      } else {
        const response = await api<{ close_at: string }>(
          `/ballots/${props.ballotId}/close-countdown`,
          { method: 'POST' },
        )
        closeAt.value = response.close_at
      }
      now.value = Date.now()
      confirmCloseOpen.value = false
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Could not close this vote.'
    } finally {
      closing.value = false
    }
  }
</script>

<style scoped>
  .vote-monitor {
    overflow: hidden;
    background: #fff;
  }
  .monitor-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 20px 22px;
  }
  .monitor-heading h3 {
    margin-top: 4px;
    color: #304238;
    font-family: 'Playfair Display', serif;
    font-size: 20px;
  }
  .monitor-heading p {
    margin: 4px 0 0;
    font-size: 12px;
  }
  .monitor-heading .close-countdown {
    color: #9e2f2f;
    font-size: 15px;
    font-weight: 700;
  }
  .monitor-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .voter-list {
    padding: 0 16px;
  }
  .voter-row {
    min-height: 54px;
    border-top: 1px solid #edf0ec;
  }
  .monitor-footer {
    padding: 10px 22px;
    border-top: 1px solid #edf0ec;
    color: #87928b;
    font-size: 11px;
  }
  @media (max-width: 560px) {
    .monitor-heading {
      align-items: flex-start;
      flex-direction: column;
    }
    .monitor-actions {
      width: 100%;
      justify-content: space-between;
      flex-wrap: wrap;
    }
  }
</style>
